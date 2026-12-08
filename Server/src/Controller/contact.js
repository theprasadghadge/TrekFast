import Contact from "../model/contact.js";
import { sendMail } from "../utils/mailer.js";

export const createContact = async (req, res) => {
  try {
    const { fullName, email, phone, subject, message } = req.body;

    // Save contact message in database first.
    const newContact = await Contact.create({
      fullName,
      email,
      phone,
      subject,
      message,
    });

    // Emails are best-effort. They must never block or fail the request,
    // because the message is already safely stored in the database.
    sendMail({
      to: email,
      subject: "Message Received",
      text: `Hello ${fullName},
Thank you for contacting us.
We have received your message.
Our team will get back to you soon.
Thank you!

Regards,
Support Team`,
    }).catch((e) => console.error("[contact] user mail failed:", e.message));

    sendMail({
      to: process.env.GMAIL,
      subject: `Message from ${email}`,
      replyTo: email,
      text: `
Name: ${fullName}
Email: ${email}
Phone: ${phone}
Subject: ${subject}

Message:
${message}
`,
    }).catch((e) => console.error("[contact] company mail failed:", e.message));

    res.status(201).json({
      success: true,
      message: "Message sent successfully",
    });
  } catch (error) {
    console.error("[contact] error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process contact request",
    });
  }
};
