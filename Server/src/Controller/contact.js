import Contact from "../model/contact.js";
import { sendMail } from "../utils/mailer.js";
import { config } from "../config.js";
import { requireEmail, requirePhone, requireString } from "../utils/helpers.js";

export const createContact = async (req, res) => {
  const fullName = requireString(req.body.fullName, "Full name", { max: 120 });
  const email = requireEmail(req.body.email, "Email");
  const phone = requirePhone(req.body.phone, "Phone number");
  const subject = requireString(req.body.subject, "Subject", { max: 200 });
  const message = requireString(req.body.message, "Message", { max: 5000 });

  const newContact = await Contact.create({ fullName, email, phone, subject, message });

  sendMail({
    to: email,
    subject: "Message Received - TrekFast",
    text: `Hello ${fullName},\nThank you for contacting us.\nWe have received your message and our team will get back to you soon.\n\nRegards,\nTrekFast Support Team`,
  }).catch((e) => console.error("[contact] user mail failed:", e.message));

  sendMail({
    to: config.supportEmail,
    subject: `Contact message from ${email}`,
    replyTo: email,
    text: `Name: ${fullName}\nEmail: ${email}\nPhone: ${phone}\nSubject: ${subject}\n\nMessage:\n${message}`,
  }).catch((e) => console.error("[contact] support mail failed:", e.message));

  res.status(201).json({
    success: true,
    message: "Message sent successfully",
    id: newContact._id,
  });
};
