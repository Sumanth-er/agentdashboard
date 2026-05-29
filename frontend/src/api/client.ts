import axios from "axios";

export const api = axios.create({
  baseURL: "/api",
});

export type DateFilter = {
  year: number;
  month?: number;
  start?: string; // YYYY-MM-DD
  end?: string;   // YYYY-MM-DD (exclusive)
};

const params = (f: DateFilter) => {
  // Custom range wins over year/month if both are present.
  if (f.start && f.end) return { start: f.start, end: f.end };
  return f.month ? { year: f.year, month: f.month } : { year: f.year };
};

export const fetchSummary = (f: DateFilter) =>
  api.get("/dashboard/summary", { params: params(f) }).then((r) => r.data);

export const fetchCloudCost = (f: DateFilter) =>
  api.get("/dashboard/cloud-cost", { params: params(f) }).then((r) => r.data);

export const fetchProjects = (f: DateFilter) =>
  api.get("/dashboard/projects", { params: params(f) }).then((r) => r.data);

export const fetchUsersBreakdown = (f: DateFilter) =>
  api.get("/dashboard/users", { params: params(f) }).then((r) => r.data);

export const fetchOrgs = (f: DateFilter) =>
  api.get("/dashboard/orgs", { params: params(f) }).then((r) => r.data);

export const fetchTokenMix = (f: DateFilter) =>
  api.get("/dashboard/token-mix", { params: params(f) }).then((r) => r.data);

export const fetchAgentList = (f: DateFilter) =>
  api.get("/agents/list", { params: params(f) }).then((r) => r.data);

export const fetchAgentDetail = (agent: string, f: DateFilter) =>
  api.get("/agents/detail", { params: { agent, ...params(f) } }).then((r) => r.data);

export const fetchUserList = (f: DateFilter) =>
  api.get("/users/list", { params: params(f) }).then((r) => r.data);

export const fetchUserDetail = (user_id: string, f: DateFilter) =>
  api.get("/users/detail", { params: { user_id, ...params(f) } }).then((r) => r.data);
