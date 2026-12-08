import { all, fork } from "redux-saga/effects";
import authSaga from "@/features/auth/authSaga";
import userSaga from "@/features/users/userSaga";
import lookupSaga from "@/features/lookups/lookupSaga";
import whatsappSaga from "../features/whatsapp/whatsappSaga";
import attendanceSaga from "@/features/attendance/attendanceSaga";

export default function* rootSaga() {
  yield all([fork(authSaga), fork(userSaga), fork(lookupSaga), fork(whatsappSaga), fork(attendanceSaga),]);
}
