export type SetupSteps = {
  board: boolean;
  people: boolean;
  task: boolean;
  canAssign: boolean;
  complete: boolean;
};

// First-run progress from data the app already loads. null while either list is loading or failed.
export function getSetupSteps(input: {
  boards?: {taskCount: number}[];
  members?: unknown[];
}): SetupSteps | null {
  const {boards, members} = input;
  if (!boards || !members) return null;
  const board = boards.length > 0;
  const people = members.length > 0;
  const task = boards.some(b => b.taskCount > 0);
  return {board, people, task, canAssign: board && people, complete: board && people && task};
}
