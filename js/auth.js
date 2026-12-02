const DEMO_ACCOUNTS = {
  admin: { password: "admin123", role: "admin" },
  manager: { password: "manager123", role: "manager" },
  employee: { password: "employee123", role: "employee" }
};

const ROLE_DASHBOARDS = {
  admin: "admin-dashboard.html",
  manager: "manager-dashboard.html",
  employee: "employee-dashboard.html"
};

function login(username, password) {
  const account = DEMO_ACCOUNTS[username];
  if (!account || account.password !== password) {
    return null;
  }

  const session = { username: username, role: account.role };
  sessionStorage.setItem("session", JSON.stringify(session));
  return session;
}

function getSession() {
  const savedSession = sessionStorage.getItem("session");
  if (!savedSession) {
    return null;
  }

  try {
    const session = JSON.parse(savedSession);
    const account = session && DEMO_ACCOUNTS[session.username];
    if (account && session.role === account.role) {
      return { username: session.username, role: account.role };
    }
  } catch {
    sessionStorage.removeItem("session");
  }

  sessionStorage.removeItem("session");
  return null;
}

function openDashboard(role) {
  const dashboard = ROLE_DASHBOARDS[role];
  if (dashboard) {
    window.location.href = "dashboard/" + dashboard;
  }
}

function requireRole(role) {
  const session = getSession();
  if (!session) {
    window.location.href = "../index.html";
    return false;
  }

  if (session.role !== role) {
    window.location.href = ROLE_DASHBOARDS[session.role];
    return false;
  }

  return true;
}

function logout() {
  sessionStorage.removeItem("session");
  window.location.href = "../index.html";
}
