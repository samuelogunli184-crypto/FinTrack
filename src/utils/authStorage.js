const USER_STATE_KEYS = ["user", "currentUser", "loggedInUser", "isLoggedIn", "subscription", "currentPlan"];

export function clearUserAuthState() {
  localStorage.removeItem("token");
  USER_STATE_KEYS.forEach(key => localStorage.removeItem(key));
  USER_STATE_KEYS.forEach(key => sessionStorage.removeItem(key));
}

export function clearStaleUserIdentity() {
  USER_STATE_KEYS.forEach(key => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });
}
