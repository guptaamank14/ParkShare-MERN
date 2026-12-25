import { api } from "./api.js";

export const parkingLotService = {
  async list(params = {}) {
    const { data } = await api.get("/parking-lots", { params });
    return data;
  },
  async get(id) {
    const { data } = await api.get(`/parking-lots/${id}`);
    return data.parkingLot;
  },
  async slots(id, params = {}) {
    const { data } = await api.get(`/parking-lots/${id}/slots`, { params });
    return data.parkingSlots;
  },
  async availability(id, params) {
    const { data } = await api.get(`/parking-lots/${id}/availability`, { params });
    return data;
  },
  async create(payload) {
    const { data } = await api.post("/parking-lots", payload);
    return data.parkingLot;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/parking-lots/${id}`, payload);
    return data.parkingLot;
  },
  async deactivate(id) {
    const { data } = await api.delete(`/parking-lots/${id}`);
    return data.parkingLot;
  },
};
