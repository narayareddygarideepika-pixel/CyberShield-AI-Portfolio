export type ResumeDraftContent = {
  name: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string;
  experience: string;
  education: string;
};

export type ResumeDraftSummary = {
  id: number;
  title: string;
  created_at: string;
};

export type ResumeDraftRecord = ResumeDraftSummary & {
  content: ResumeDraftContent;
};