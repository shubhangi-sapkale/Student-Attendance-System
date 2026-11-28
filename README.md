# CampusAttend - College Attendance Management System

CampusAttend is a lecture-wise college attendance system built with Node.js, Express, MongoDB/Mongoose, Bootstrap 5 and Vanilla JavaScript.

## College workflow

- Admin creates classes, subjects and lecture timetable.
- Every lecture is exactly 60 minutes.
- Different faculty members can teach different subjects/lecture slots.
- Faculty can mark attendance only for their assigned lecture.
- Attendance is stored by **student + date + lecture** and therefore subject-wise attendance is available.
- Students have their own login and dashboard.
- Student dashboard shows overall attendance and subject-wise attendance percentage.
- Absent students can trigger the existing Twilio parent notification service.
- Login page includes a Forgot Password option using registered email + phone verification.

## Roles

### Admin
- Manage classes, faculty and students.
- Assign faculty to classes.
- Create subjects.
- Create 1-hour lecture slots and assign faculty.
- View attendance reports.

### Faculty
- Login with faculty account.
- See only their scheduled lecture slots.
- Mark attendance for their lecture.
- View attendance reports for their classes.

### Student
- Personal login.
- View overall attendance.
- View subject-wise attendance.
- View lecture-wise attendance history.

## Demo accounts

Admin: `admin@college.edu` / `Admin@123`

Faculty: `anita@college.edu` / `Teacher@123`

Student: `student1@college.edu` / `Student@123`

## Run

```bash
cd backend
npm install
npm run seed
npm start
```

Open:

`http://localhost:5000/`

The root page is the animated public landing page. Click **Get Started** to open login.

## Environment

Copy `.env.example` to `.env` and configure MongoDB and JWT. Twilio variables are optional for attendance itself; if Twilio is not configured, attendance is still saved.


## Important database note

This college version uses lecture-based attendance. The unique attendance rule is:

`student + lecture + date`

This allows one student to have attendance for multiple one-hour lectures on the same day while preventing duplicate attendance for the same lecture.

The seed script intentionally resets the demo database. Run `npm run seed` only when you want to recreate the demo data.

If the database was created by an older version, the seed script removes the old attendance indexes before creating the new MongoDB-compatible indexes.
