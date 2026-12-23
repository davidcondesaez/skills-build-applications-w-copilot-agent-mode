import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError(400, 'Activity data is required');
  const { userId, teamId, type, minutes } = input as Record<string, unknown>;
  if (
    typeof userId !== 'string' ||
    typeof teamId !== 'string' ||
    typeof type !== 'string' ||
    type.trim().length === 0 ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes < 1
  ) throw httpError(400, 'A valid userId, teamId, type, and minutes are required');
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(teamId)) {
    throw httpError(400, 'Invalid user or team ID');
  }
  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user || !team) throw httpError(404, 'User or team not found');
  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError(400, 'Team data is required');
  const { name, mascot, members } = input as Record<string, unknown>;
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw httpError(400, 'Team name is required');
  }
  const memberIds = Array.isArray(members)
    ? members.filter((member): member is string => typeof member === 'string')
    : [];
  if (memberIds.some((memberId) => !mongoose.isValidObjectId(memberId))) {
    throw httpError(400, 'Invalid team member ID');
  }
  if (memberIds.length > 0) {
    const foundCount = await User.countDocuments({ _id: { $in: memberIds } });
    if (foundCount !== memberIds.length) throw httpError(404, 'One or more team members not found');
  }
  return Team.create({
    name: name.trim(),
    mascot: typeof mascot === 'string' ? mascot : '',
    members: memberIds,
  });
}

export async function getLeaderboard() {
  const teams = await Team.find().lean();
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const totalByTeam = new Map(totals.map((entry) => [entry._id.toString(), entry.totalPoints]));
  return teams
    .map((team) => ({ teamName: team.name, totalPoints: totalByTeam.get(team._id.toString()) ?? 0 }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError(404, 'User not found');
  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const activityFocus: Record<string, string> = {
    run: 'endurance',
    walk: 'endurance',
    cycle: 'endurance',
    strength: 'strength',
    yoga: 'mobility',
    mobility: 'mobility',
  };
  const focus = recentActivity?.type ? activityFocus[recentActivity.type.toLowerCase()] : undefined;
  const targetFocus = focus ?? user.fitnessGoal;
  const workout = await Workout.findOne({ focus: targetFocus }).lean();
  if (!workout) return [];
  const reason = recentActivity
    ? `Matches your recent ${recentActivity.type} activity and ${targetFocus} focus`
    : `Matches your ${targetFocus} fitness goal`;
  return [{ ...workout, reason }];
}

export { User };
