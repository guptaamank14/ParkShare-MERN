import { api } from "./api.js";

export const bookingService = {
  async create(payload) {
    const { data } = await api.post("/bookings", payload);
    return data.booking;
  },
  async mine(params = {}) {
    const { data } = await api.get("/bookings/me", { params });
    return data;
  },
  async get(id) {
    const { data } = await api.get(`/bookings/${id}`);
    return data.booking;
  },
  async cancel(id) {
    const { data } = await api.patch(`/bookings/${id}/cancel`);
    return data.booking;
  },
  async list(params = {}) {
    const { data } = await api.get("/bookings", { params });
    return data;
  },
};
