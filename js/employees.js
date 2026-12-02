(function () {
  const role = document.body.dataset.role;
  if (!requireRole(role)) {
    return;
  }

  const session = getSession();
  const EMPLOYEE_KEY = "northstarEmployees";
  const LEAVE_KEY = "northstarLeaveRequests";
  const message = document.getElementById("app-message");
  const content = document.getElementById("dashboard-content");
  let employees;
  let leaveRequests;
  let storageReady = true;
  let adminEventsAttached = false;
  let leaveEventsAttached = false;

  const seededEmployees = [
    { id: "EMP-1001", username: "admin", fullName: "Avery Brooks", email: "avery.brooks@northstar.test", department: "People", position: "People Administrator", manager: "", startDate: "2022-03-14", status: "Active" },
    { id: "EMP-1002", username: "manager", fullName: "Taylor Morgan", email: "taylor.morgan@northstar.test", department: "Operations", position: "Team Manager", manager: "admin", startDate: "2021-08-02", status: "Active" },
    { id: "EMP-1003", username: "employee", fullName: "Olivia Bennett", email: "olivia.bennett@northstar.test", department: "Operations", position: "Operations Associate", manager: "manager", startDate: "2024-06-17", status: "Active" },
    { id: "EMP-1004", username: "teammate", fullName: "Jordan Lee", email: "jordan.lee@northstar.test", department: "Customer Care", position: "Support Specialist", manager: "manager", startDate: "2023-10-09", status: "Active" }
  ];

  document.getElementById("account-name").textContent = session.username;
  document.getElementById("account-role").textContent = roleLabel(role);
  document.getElementById("account-avatar").textContent = session.username.charAt(0).toUpperCase();
  document.getElementById("logout").addEventListener("click", logout);

  try {
    employees = readCollection(EMPLOYEE_KEY, seededEmployees);
    leaveRequests = readCollection(LEAVE_KEY, []);
  } catch (error) {
    storageReady = false;
    employees = [];
    leaveRequests = [];
    showMessage("People data could not be loaded or initialized in this browser.", true);
    console.error("Unable to load people data:", error);
  }

  function roleLabel(value) {
    return { admin: "Administrator", manager: "Manager", employee: "Employee" }[value] || value;
  }

  function readCollection(key, initialValue) {
    const savedValue = localStorage.getItem(key);
    if (savedValue === null) {
      localStorage.setItem(key, JSON.stringify(initialValue));
      return initialValue.slice();
    }

    const value = JSON.parse(savedValue);
    if (!Array.isArray(value)) {
      throw new Error("Stored collection is not a list: " + key);
    }
    return value;
  }

  function persist(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      showMessage("Your changes could not be saved in this browser.", true);
      console.error("Unable to save " + key + ":", error);
      return false;
    }
  }

  function showMessage(text, isError) {
    message.textContent = text;
    message.className = "toast" + (isError ? " is-error" : " is-success");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[character];
    });
  }

  function localDateString(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" +
      String(date.getDate()).padStart(2, "0");
  }

  function formatDate(date) {
    const parsedDate = new Date(date + "T00:00:00");
    if (Number.isNaN(parsedDate.getTime())) {
      return "Invalid date";
    }
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(parsedDate);
  }

  function employeeFor(username) {
    if (!username) {
      return null;
    }
    return employees.find(function (employee) { return employee.username === username; });
  }

  function teamEmployees() {
    return employees.filter(function (employee) { return employee.manager === session.username; });
  }

  function managedRequests() {
    if (role === "admin") {
      return leaveRequests;
    }
    return leaveRequests.filter(function (request) {
      const owner = employeeFor(request.owner);
      return owner && owner.manager === session.username;
    });
  }

  function statCard(label, value, note) {
    return '<article class="stat-card"><span class="stat-label">' + escapeHtml(label) +
      '</span><strong class="stat-value">' + escapeHtml(value) + '</strong><span class="stat-note">' +
      escapeHtml(note) + "</span></article>";
  }

  function renderAdmin() {
    const activeCount = employees.filter(function (employee) { return employee.status === "Active"; }).length;
    const pendingCount = leaveRequests.filter(function (request) { return request.status === "Pending"; }).length;
    const departments = new Set(employees.map(function (employee) { return employee.department; })).size;
    const managerOptions = employees.filter(function (employee) {
      return employee.username === "manager" || employee.position.toLowerCase().includes("manager");
    });

    content.innerHTML =
      '<section class="page-intro" id="overview"><div><p class="eyebrow">PEOPLE OPERATIONS</p>' +
      '<h1>People overview</h1><p>Keep your employee directory and team requests in one place.</p></div>' +
      '<span class="date-stamp">' + escapeHtml(formatDate(localDateString(new Date()))) + "</span></section>" +
      '<section class="stats-grid">' +
      statCard("Team members", employees.length, "Across the organization") +
      statCard("Active employees", activeCount, "Currently on the roster") +
      statCard("Departments", departments, "Represented in the directory") +
      statCard("Leave to review", pendingCount, "Requests awaiting a decision") +
      "</section>" +
      '<section class="section-block" id="employees"><div class="section-heading"><div><p class="eyebrow">DIRECTORY</p>' +
      '<h2>Employee records</h2><p>Add, update, and maintain employee information.</p></div></div>' +
      '<div class="workspace-grid"><form class="panel employee-form" id="employee-form">' +
      '<div class="panel-title"><span class="panel-icon">+</span><div><h3 id="employee-form-title">Add an employee</h3>' +
      '<p>Complete the employee details below.</p></div></div>' +
      '<input type="hidden" name="id" id="employee-id">' +
      '<label>Full name<input name="fullName" required maxlength="80" placeholder="e.g. Sam Rivera"></label>' +
      '<label>Work email<input name="email" type="email" required maxlength="120" placeholder="name@company.com"></label>' +
      '<div class="form-pair"><label>Department<input name="department" required maxlength="60" placeholder="e.g. Design"></label>' +
      '<label>Position<input name="position" required maxlength="70" placeholder="e.g. Product Designer"></label></div>' +
      '<div class="form-pair"><label>Manager<select name="manager" id="employee-manager"><option value="">Unassigned</option>' +
      managerOptions.map(function (manager) {
        return '<option value="' + escapeHtml(manager.username) + '">' + escapeHtml(manager.fullName) + "</option>";
      }).join("") + "</select></label>" +
      '<label>Start date<input name="startDate" type="date" required></label></div>' +
      '<div class="form-actions"><button class="button button-primary" type="submit" id="employee-submit">Save employee</button>' +
      '<button class="button button-quiet" type="button" id="cancel-edit" hidden>Cancel edit</button></div></form>' +
      '<section class="panel directory-panel"><div class="panel-title"><div><h3>Directory</h3>' +
      '<p id="directory-count">' + employees.length + " employee record" + (employees.length === 1 ? "" : "s") + "</p></div>" +
      '<input class="table-search" id="employee-search" type="search" placeholder="Search people" aria-label="Search employees"></div>' +
      '<div class="directory-results">' + renderEmployeeTable(employees, true) + "</div></section></div></section>" +
      '<section class="section-block" id="leave-requests"><div class="section-heading"><div><p class="eyebrow">TIME AWAY</p>' +
      '<h2>Leave requests</h2><p>Review and record employee leave decisions.</p></div></div>' +
      '<section class="panel">' + renderLeaveTable(leaveRequests, true) + "</section></section>";

    setupAdminEvents();
  }

  function renderManager() {
    const team = teamEmployees();
    const requests = managedRequests();
    const pendingCount = requests.filter(function (request) { return request.status === "Pending"; }).length;
    content.innerHTML =
      '<section class="page-intro" id="overview"><div><p class="eyebrow">TEAM WORKSPACE</p>' +
      '<h1>Team overview</h1><p>See who is on your team and review time-away requests.</p></div>' +
      '<span class="date-stamp">' + escapeHtml(formatDate(localDateString(new Date()))) + "</span></section>" +
      '<section class="stats-grid">' +
      statCard("Team members", team.length, "Reporting to you") +
      statCard("Active", team.filter(function (employee) { return employee.status === "Active"; }).length, "Currently on the team") +
      statCard("Requests to review", pendingCount, "Waiting for your decision") +
      "</section>" +
      '<section class="section-block" id="team"><div class="section-heading"><div><p class="eyebrow">YOUR TEAM</p>' +
      '<h2>Team directory</h2><p>Employee details for your direct reports.</p></div></div>' +
      '<section class="panel">' + renderEmployeeTable(team, false) + "</section></section>" +
      '<section class="section-block" id="leave-requests"><div class="section-heading"><div><p class="eyebrow">TIME AWAY</p>' +
      '<h2>Leave requests</h2><p>Approve or decline requests from your team.</p></div></div>' +
      '<section class="panel">' + renderLeaveTable(requests, true) + "</section></section>";
    setupLeaveEvents();
  }

  function renderEmployee() {
    const employee = employeeFor(session.username);
    const myRequests = leaveRequests.filter(function (request) { return request.owner === session.username; })
      .sort(function (left, right) { return right.submittedAt.localeCompare(left.submittedAt); });
    if (!employee) {
      content.innerHTML = '<section class="page-intro"><div><p class="eyebrow">MY WORKSPACE</p>' +
        '<h1>Profile unavailable</h1><p>Your employee profile could not be found. Please contact your administrator.</p></div></section>';
      return;
    }

    content.innerHTML =
      '<section class="page-intro" id="overview"><div><p class="eyebrow">EMPLOYEE WORKSPACE</p>' +
      '<h1>Good to see you, ' + escapeHtml(employee.fullName.split(" ")[0]) + '</h1>' +
      '<p>Your profile and time-away requests, together in one place.</p></div>' +
      '<span class="date-stamp">' + escapeHtml(formatDate(localDateString(new Date()))) + "</span></section>" +
      '<div class="employee-home-grid"><section class="profile-card">' +
      '<div class="profile-top"><span class="profile-avatar">' + escapeHtml(initials(employee.fullName)) + '</span>' +
      '<div><p class="eyebrow">EMPLOYEE PROFILE</p><h2>' + escapeHtml(employee.fullName) + '</h2><p>' +
      escapeHtml(employee.position) + "</p></div></div>" +
      '<dl class="profile-details"><div><dt>Employee ID</dt><dd>' + escapeHtml(employee.id) +
      '</dd></div><div><dt>Department</dt><dd>' + escapeHtml(employee.department) +
      '</dd></div><div><dt>Work email</dt><dd>' + escapeHtml(employee.email) +
      '</dd></div><div><dt>Start date</dt><dd>' + escapeHtml(formatDate(employee.startDate)) +
      '</dd></div><div><dt>Manager</dt><dd>' + escapeHtml((employeeFor(employee.manager) || {}).fullName || "—") +
      '</dd></div><div><dt>Status</dt><dd><span class="status status-active">' + escapeHtml(employee.status) +
      "</span></dd></div></dl></section>" +
      '<section class="panel leave-form-panel" id="leave-form-section"><div class="panel-title"><span class="panel-icon">↗</span>' +
      '<div><h3>Request time away</h3><p>Send a leave request to your manager.</p></div></div>' +
      '<form class="leave-form" id="leave-form"><label>Leave type<select name="type" required>' +
      '<option value="">Choose a type</option><option>Annual leave</option><option>Sick leave</option>' +
      '<option>Personal leave</option><option>Other</option></select></label>' +
      '<div class="form-pair"><label>From<input type="date" name="startDate" id="leave-start" required></label>' +
      '<label>To<input type="date" name="endDate" id="leave-end" required></label></div>' +
      '<label>Note for your manager<textarea name="note" rows="3" maxlength="300" placeholder="Add context (optional)"></textarea></label>' +
      '<button class="button button-primary" type="submit">Submit request</button></form></section></div>' +
      '<section class="section-block" id="leave-requests"><div class="section-heading"><div><p class="eyebrow">REQUEST HISTORY</p>' +
      '<h2>Your leave requests</h2><p>Check the status of each request.</p></div></div>' +
      '<section class="panel">' + renderLeaveTable(myRequests, false) + "</section></section>";
    setupEmployeeEvents();
  }

  function initials(fullName) {
    return fullName.split(/\s+/).slice(0, 2).map(function (part) { return part.charAt(0); }).join("");
  }

  function renderEmployeeTable(items, canEdit) {
    if (!items.length) {
      return '<div class="empty-state"><strong>No employees to show</strong>Employee records will appear here.</div>';
    }
    const rows = items.slice().sort(function (left, right) {
      return left.fullName.localeCompare(right.fullName);
    }).map(function (employee) {
      const manager = employeeFor(employee.manager);
      const actions = canEdit
        ? '<td><div class="row-actions"><button class="text-button" type="button" data-action="edit-employee" data-id="' +
          escapeHtml(employee.id) + '">Edit</button><button class="text-button text-danger" type="button" data-action="delete-employee" data-id="' +
          escapeHtml(employee.id) + '">Remove</button></div></td>'
        : "";
      return "<tr><td><div class=\"person-cell\"><span class=\"table-avatar\">" + escapeHtml(initials(employee.fullName)) +
        '</span><div><strong>' + escapeHtml(employee.fullName) + "</strong><small>" + escapeHtml(employee.id) +
        "</small></div></div></td><td>" + escapeHtml(employee.position) + "<small>" +
        escapeHtml(employee.department) + "</small></td><td>" + escapeHtml(manager ? manager.fullName : "—") +
        "</td><td>" + escapeHtml(employee.email) + '</td><td><span class="status ' +
        (employee.status === "Active" ? "status-active" : "status-inactive") + '">' + escapeHtml(employee.status) +
        "</span></td>" + actions + "</tr>";
    }).join("");
    return '<div class="table-scroll"><table class="data-table"><thead><tr><th>Employee</th><th>Role</th>' +
      "<th>Manager</th><th>Email</th><th>Status</th>" + (canEdit ? "<th></th>" : "") +
      "</tr></thead><tbody>" + rows + "</tbody></table></div>";
  }

  function renderLeaveTable(items, canReview) {
    if (!items.length) {
      return '<div class="empty-state"><strong>No leave requests</strong>Requests will appear here when submitted.</div>';
    }
    const rows = items.slice().sort(function (left, right) {
      return right.submittedAt.localeCompare(left.submittedAt);
    }).map(function (request) {
      const owner = employeeFor(request.owner);
      const controls = canReview && request.status === "Pending"
        ? '<div class="row-actions"><button class="button button-approve" type="button" data-action="approve-leave" data-id="' +
          escapeHtml(request.id) + '">Approve</button><button class="button button-decline" type="button" data-action="decline-leave" data-id="' +
          escapeHtml(request.id) + '">Decline</button></div>'
        : '<span class="muted">—</span>';
      return "<tr>" + (canReview ? "<td><strong>" + escapeHtml(owner ? owner.fullName : request.owner) +
        "</strong><small>" + escapeHtml(owner ? owner.department : "") + "</small></td>" : "") +
        "<td><strong>" + escapeHtml(request.type) + "</strong><small>" + escapeHtml(request.note || "No note") +
        "</small></td><td>" + escapeHtml(formatDate(request.startDate)) + "<small>to " +
        escapeHtml(formatDate(request.endDate)) + "</small></td><td>" +
        escapeHtml(formatDate(request.submittedAt)) + '</td><td><span class="status status-' +
        escapeHtml(request.status.toLowerCase()) + '">' + escapeHtml(request.status) + "</span></td>" +
        (canReview ? "<td>" + controls + "</td>" : "") + "</tr>";
    }).join("");
    return '<div class="table-scroll"><table class="data-table"><thead><tr>' +
      (canReview ? "<th>Employee</th>" : "") + "<th>Request</th><th>Dates</th><th>Submitted</th><th>Status</th>" +
      (canReview ? "<th></th>" : "") + "</tr></thead><tbody>" + rows + "</tbody></table></div>";
  }

  function setupAdminEvents() {
    const form = document.getElementById("employee-form");
    const startDate = form.elements.startDate;
    startDate.value = localDateString(new Date());
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!storageReady) {
        showMessage("People data is unavailable; changes cannot be saved.", true);
        return;
      }
      const values = new FormData(form);
      const id = String(values.get("id"));
      const employeeData = {
        id: id || nextEmployeeId(),
        username: id ? (employees.find(function (employee) { return employee.id === id; }) || {}).username || "" : "",
        fullName: String(values.get("fullName")).trim(),
        email: String(values.get("email")).trim(),
        department: String(values.get("department")).trim(),
        position: String(values.get("position")).trim(),
        manager: String(values.get("manager") || ""),
        startDate: String(values.get("startDate")),
        status: id ? (employees.find(function (employee) { return employee.id === id; }) || {}).status || "Active" : "Active"
      };
      if (id) {
        const index = employees.findIndex(function (employee) { return employee.id === id; });
        if (index < 0) {
          showMessage("That employee record no longer exists. Refresh and try again.", true);
          return;
        }
        const previous = employees[index];
        employees[index] = employeeData;
        if (!persist(EMPLOYEE_KEY, employees)) {
          employees[index] = previous;
          return;
        }
        showMessage("Employee record updated.", false);
      } else {
        employees.push(employeeData);
        if (!persist(EMPLOYEE_KEY, employees)) {
          employees.pop();
          return;
        }
        showMessage("Employee added to the directory.", false);
      }
      renderAdmin();
      document.getElementById("employees").scrollIntoView({ behavior: "smooth" });
    });

    document.getElementById("cancel-edit").addEventListener("click", resetEmployeeForm);
    if (!adminEventsAttached) {
      content.addEventListener("click", function (event) {
        const button = event.target.closest("button[data-action]");
        if (!button) {
          return;
        }
        const employee = employees.find(function (item) { return item.id === button.dataset.id; });
        if (!employee) {
          return;
        }
        if (button.dataset.action === "edit-employee") {
          const editForm = document.getElementById("employee-form");
          editForm.elements.id.value = employee.id;
          editForm.elements.fullName.value = employee.fullName;
          editForm.elements.email.value = employee.email;
          editForm.elements.department.value = employee.department;
          editForm.elements.position.value = employee.position;
          editForm.elements.manager.value = employee.manager;
          editForm.elements.startDate.value = employee.startDate;
          document.getElementById("employee-form-title").textContent = "Edit employee";
          document.getElementById("employee-submit").textContent = "Save changes";
          document.getElementById("cancel-edit").hidden = false;
          editForm.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (button.dataset.action === "delete-employee" && window.confirm("Remove " + employee.fullName + " from the directory?")) {
          const previous = employees;
          employees = employees.filter(function (item) { return item.id !== employee.id; });
          if (persist(EMPLOYEE_KEY, employees)) {
            showMessage("Employee removed from the directory.", false);
            renderAdmin();
          } else {
            employees = previous;
          }
        }
      });
      content.addEventListener("input", function (event) {
        if (event.target.id !== "employee-search") {
          return;
        }
        const query = event.target.value.trim().toLowerCase();
        const filtered = employees.filter(function (employee) {
          return [employee.fullName, employee.email, employee.department, employee.position, employee.id]
            .some(function (value) { return value.toLowerCase().includes(query); });
        });
        document.getElementById("directory-count").textContent =
          filtered.length + (query ? " matching record" : " employee record") + (filtered.length === 1 ? "" : "s");
        document.querySelector(".directory-results").innerHTML = renderEmployeeTable(filtered, true);
      });
      adminEventsAttached = true;
    }
    setupLeaveEvents();
  }

  function resetEmployeeForm() {
    const form = document.getElementById("employee-form");
    form.reset();
    form.elements.id.value = "";
    form.elements.startDate.value = localDateString(new Date());
    document.getElementById("employee-form-title").textContent = "Add an employee";
    document.getElementById("employee-submit").textContent = "Save employee";
    document.getElementById("cancel-edit").hidden = true;
  }

  function nextEmployeeId() {
    const highest = employees.reduce(function (current, employee) {
      const number = Number(employee.id.replace(/\D/g, ""));
      return Number.isFinite(number) ? Math.max(current, number) : current;
    }, 1000);
    return "EMP-" + String(highest + 1);
  }

  function setupLeaveEvents() {
    if (leaveEventsAttached) {
      return;
    }
    content.addEventListener("click", function (event) {
      const button = event.target.closest("button[data-action]");
      if (!button || (button.dataset.action !== "approve-leave" && button.dataset.action !== "decline-leave")) {
        return;
      }
      if (!storageReady || (role !== "admin" && role !== "manager")) {
        showMessage("You don't have permission to review leave requests.", true);
        return;
      }
      const request = leaveRequests.find(function (item) { return item.id === button.dataset.id; });
      if (!request || request.status !== "Pending") {
        showMessage("This request has already been reviewed.", true);
        return;
      }
      const owner = employeeFor(request.owner);
      if (role === "manager" && (!owner || owner.manager !== session.username)) {
        showMessage("You can only review requests from your direct reports.", true);
        return;
      }
      const previousStatus = request.status;
      request.status = button.dataset.action === "approve-leave" ? "Approved" : "Declined";
      request.reviewedBy = session.username;
      if (persist(LEAVE_KEY, leaveRequests)) {
        showMessage("Leave request " + request.status.toLowerCase() + ".", false);
        renderCurrentDashboard();
      } else {
        request.status = previousStatus;
        delete request.reviewedBy;
      }
    });
    leaveEventsAttached = true;
  }

  function setupEmployeeEvents() {
    const form = document.getElementById("leave-form");
    const startInput = document.getElementById("leave-start");
    const endInput = document.getElementById("leave-end");
    startInput.min = localDateString(new Date());
    endInput.min = localDateString(new Date());
    startInput.addEventListener("change", function () {
      endInput.min = startInput.value || localDateString(new Date());
    });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!storageReady) {
        showMessage("People data is unavailable; your request cannot be saved.", true);
        return;
      }
      const values = new FormData(form);
      const startDateValue = String(values.get("startDate"));
      const endDateValue = String(values.get("endDate"));
      if (startDateValue < localDateString(new Date()) || endDateValue < startDateValue) {
        showMessage("Choose a current or future start date and an end date on or after it.", true);
        return;
      }
      const request = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        owner: session.username,
        type: String(values.get("type")),
        startDate: startDateValue,
        endDate: endDateValue,
        note: String(values.get("note") || "").trim(),
        submittedAt: localDateString(new Date()),
        status: "Pending"
      };
      leaveRequests.push(request);
      if (persist(LEAVE_KEY, leaveRequests)) {
        showMessage("Leave request submitted to your manager.", false);
        renderEmployee();
      } else {
        leaveRequests.pop();
      }
    });
  }

  function renderCurrentDashboard() {
    if (role === "admin") {
      renderAdmin();
    } else if (role === "manager") {
      renderManager();
    } else {
      renderEmployee();
    }
  }

  function renderNavigation() {
    const items = role === "admin"
      ? [["overview", "Overview"], ["employees", "Directory"], ["leave-requests", "Leave requests"]]
      : role === "manager"
        ? [["overview", "Overview"], ["team", "My team"], ["leave-requests", "Leave requests"]]
        : [["overview", "My profile"], ["leave-form-section", "Request time away"], ["leave-requests", "My requests"]];
    document.getElementById("app-nav").innerHTML = items.map(function (item, index) {
        return '<a class="nav-link' + (index === 0 ? " active" : "") + '" href="#' + item[0] +
          '"><span class="nav-symbol">' + ["◫", "▤", "↗"][index] + "</span>" + item[1] + "</a>";
      }).join("");
    document.getElementById("app-nav").addEventListener("click", function (event) {
      const link = event.target.closest(".nav-link");
      if (!link) {
        return;
      }
      document.querySelectorAll(".nav-link").forEach(function (navLink) { navLink.classList.remove("active"); });
      link.classList.add("active");
    });
  }

  renderNavigation();
  renderCurrentDashboard();
})();
