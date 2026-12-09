import api from './api';

const familyInformationService = {
  get: async () => {
    const response = await api.get('/familytree/information');
    return response.data;
  },

  update: async (information) => {
    const response = await api.put('/familytree/information', information);
    return response.data;
  },
};

export default familyInformationService;
