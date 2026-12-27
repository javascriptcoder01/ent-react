// rootReducer.js
import { combineReducers } from "@reduxjs/toolkit";
import auth from "@/features/auth/authSlice";
import users from "@/features/users/userSlice";
import lookups from "@/features/lookups/lookupSlice";
import whatsapp from "@/features/whatsapp/whatsappSlice";
import attendance from "@/features/attendance/attendanceSlice";
import billbook from "@/features/billbook/billbookSlice";
import stock from "@/features/stock/stockSlice";

export default combineReducers({ auth, users, lookups, whatsapp, attendance, billbook, stock });
