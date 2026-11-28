const twilio = require("twilio");

async function sendAbsentNotification({ student, date, subject, lectureNumber, startTime, endTime }) {
  const dateText = date instanceof Date
    ? date.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })
    : String(date);

  const subjectName = typeof subject === "object" ? (subject.name || subject.code || "your subject") : "your subject";
  const message =
    `Dear ${student.parentName},\n\n` +
    `${student.fullName} was marked ABSENT for ${subjectName} ` +
    `Lecture ${lectureNumber || ""} (${startTime || ""}-${endTime || ""}) on ${dateText} ` +
    `at the college.\n\nThank you.`;

  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_PHONE_NUMBER) {
    return {
      success: false,
      message,
      errorMessage: "Notification provider is not configured."
    };
  }

  try {
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    const result = await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: student.parentPhone
    });

    return {
      success: true,
      message,
      providerMessageId: result.sid,
      sentAt: new Date()
    };
  } catch (error) {
    return {
      success: false,
      message,
      errorMessage: "Notification provider request failed."
    };
  }
}

module.exports = { sendAbsentNotification };
