import { apiRequest, fetchDataset, saveGuestData } from '../core/api.js';
import { getState, setState } from '../core/store.js';

export async function getRoadmaps() {
  return fetchDataset('roadmaps');
}

export function filterRoadmaps(roadmaps, { stage = '', stream = '' } = {}) {
  return roadmaps.filter((rm) => {
    if (stage && rm.stage !== stage) return false;
    if (stream && rm.stream !== stream) return false;
    return true;
  });
}

export async function toggleMilestone(milestoneId, completed) {
  const { user, roadmapProgress } = getState();

  if (user) {
    const res = await apiRequest('user/roadmap-progress', {
      method: 'POST',
      body: { milestoneId, completed }
    });
    setState({ roadmapProgress: res.roadmapProgress, user: res.user });
    return res.roadmapProgress;
  }

  const next = completed
    ? [...new Set([...roadmapProgress, milestoneId])]
    : roadmapProgress.filter((id) => id !== milestoneId);

  saveGuestData({ roadmapProgress: next });
  setState({ roadmapProgress: next });
  return next;
}
