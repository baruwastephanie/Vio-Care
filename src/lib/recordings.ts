import { get, set } from 'idb-keyval';

export interface Recording {
  id: string;
  date: string;
  duration: number;
  audioBlob: Blob;
}

const RECORDINGS_KEY = 'viocare-recordings';

export async function saveRecording(recording: Recording): Promise<void> {
  const recordings = await getRecordings();
  recordings.unshift(recording);
  await set(RECORDINGS_KEY, recordings);
}

export async function getRecordings(): Promise<Recording[]> {
  const recordings = await get<Recording[]>(RECORDINGS_KEY);
  return recordings || [];
}

export async function deleteRecording(id: string): Promise<void> {
  const recordings = await getRecordings();
  const filtered = recordings.filter(r => r.id !== id);
  await set(RECORDINGS_KEY, filtered);
}
