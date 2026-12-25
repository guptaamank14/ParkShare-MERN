import { api } from "./api.js";

export const parkingSlotService = {
  async create(lotId, payload) {
    const { data } = await api.post(`/parking-lots/${lotId}/slots`, payload);
    return data.parkingSlot;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/parking-slots/${id}`, payload);
    return data.parkingSlot;
  },
  async deactivate(id) {
    const { data } = await api.delete(`/parking-slots/${id}`);
    return data.parkingSlot;
  },
};
