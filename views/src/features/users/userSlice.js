import { createSlice } from "@reduxjs/toolkit";
import { USER_SLICE } from "./user.constants";

const userSlice = createSlice({
  name: USER_SLICE,
  initialState: { items: [], loading: false, error: null },
  reducers: {
    employeesRequested: (state) => {
      state.loading = true;
      state.error = null;
    },
    employeesLoaded: (state, { payload }) => {
      state.loading = false;
      state.items = payload;
    },
    employeesFailed: (state, { payload }) => {
      state.loading = false;
      state.error = payload;
    },
  },
});

export const userActions = userSlice.actions;
export default userSlice.reducer;
