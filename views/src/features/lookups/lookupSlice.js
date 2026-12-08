import { createSlice } from "@reduxjs/toolkit";

const lookupSlice = createSlice({
  name: "lookups",
  initialState: { states: [], cities: [], loaded: false, loading: false },
  reducers: {
    locationsRequested: (state) => {
      if (!state.loaded) state.loading = true;
    },
    locationsLoaded: (state, { payload }) => {
      state.states = payload.states.filter((s) => s.stateCode && s.stateName);
      state.cities = payload.cities;
      state.loaded = true;
      state.loading = false;
    },
    locationsFailed: (state) => {
      state.loading = false;
    },
  },
});

export const lookupActions = lookupSlice.actions;
export default lookupSlice.reducer;
