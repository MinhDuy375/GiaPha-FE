import api from './api';

const masterDataService = {
  getOptions: async dataKey => (await api.get(`/master-data/options/${encodeURIComponent(dataKey)}`)).data,
};

export default masterDataService;
