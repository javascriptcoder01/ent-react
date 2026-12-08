// authSelectors.js
export const selectAuth = (state) => state.auth;
export const selectUser = (state) => state.auth.user;
export const selectPermissions = (state) => state.auth.permissions;
export const selectAuthStatus = (state) => state.auth.status;
