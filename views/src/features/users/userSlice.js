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
    // After PUT /hr/update-employee-status/:id: update that one employee in the list (no reload, no flicker)
    employeeStatusChanged: (state, { payload: { id, status } }) => {
      const employee = state.items.find((e) => e.id === id);
      if (employee) employee.status = status;
    },
  },
});

export const userActions = userSlice.actions;
export default userSlice.reducer;
