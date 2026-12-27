import mongoose from "mongoose";
import Trek from "../model/Trek.js";
import { ApiError } from "../utils/apiError.js";
import {
  escapeRegex,
  isValidHttpUrl,
  parseBoolean,
  requireDate,
  requireInt,
  requireNumber,
  requirePhone,
  requireString,
} from "../utils/helpers.js";

function requireUrl(value, label) {
  const url = requireString(value, label, { max: 1000, optional: true });
  if (url && !isValidHttpUrl(url)) throw new ApiError(400, `${label} must start with http:// or https://`);
  return url;
}

function buildTrekData(body, { partial = false } = {}) {
  const data = {};
  const has = (key) => !partial || body[key] !== undefined;

  if (has("trekName")) data.trekName = requireString(body.trekName, "Trek name", { max: 150 });
  if (has("location")) data.location = requireString(body.location, "Location", { max: 150 });
  if (has("state")) data.state = requireString(body.state, "State", { max: 100 });
  if (has("description")) data.description = requireString(body.description, "Description", { max: 5000 });

  if (has("difficulty")) {
    const difficulty = requireString(body.difficulty, "Difficulty", { max: 20 });
    if (!["Easy", "Moderate", "Difficult", "Extreme"].includes(difficulty)) {
      throw new ApiError(400, "Difficulty must be Easy, Moderate, Difficult or Extreme.");
    }
    data.difficulty = difficulty;
  }
  if (has("duration")) data.duration = requireString(body.duration, "Duration", { max: 100 });
  if (has("distance")) data.distance = requireString(body.distance, "Distance", { max: 100 });
  if (has("altitude")) data.altitude = requireString(body.altitude, "Altitude", { max: 100, optional: true });
  if (has("startingPoint")) data.startingPoint = requireString(body.startingPoint, "Starting point", { max: 150 });
  if (has("endingPoint")) data.endingPoint = requireString(body.endingPoint, "Ending point", { max: 150 });

  if (has("startDate")) data.startDate = requireDate(body.startDate, "Start date");
  if (has("endDate")) data.endDate = requireDate(body.endDate, "End date");
  if (has("meetingTime")) data.meetingTime = requireString(body.meetingTime, "Meeting time", { max: 50 });

  if (has("maxParticipants")) data.maxParticipants = requireInt(body.maxParticipants, "Max participants", { min: 1, max: 10000 });
  if (has("price")) data.price = requireNumber(body.price, "Price", { min: 1, max: 10000000 });
  if (has("includes")) data.includes = requireString(body.includes, "Includes", { max: 3000, optional: true });
  if (has("excludes")) data.excludes = requireString(body.excludes, "Excludes", { max: 3000, optional: true });

  if (has("organizerName")) data.organizerName = requireString(body.organizerName, "Organizer name", { max: 150 });
  if (has("organizerPhone")) data.organizerPhone = requirePhone(body.organizerPhone, "Organizer phone");
  if (has("imageUrl")) data.imageUrl = requireUrl(body.imageUrl, "Image URL");
  if (partial && body.isActive !== undefined) data.isActive = parseBoolean(body.isActive, true);

  return data;
}

function assertValidDates(startDate, endDate, { requireFuture = false } = {}) {
  if (startDate && endDate && endDate < startDate) {
    throw new ApiError(400, "End date cannot be before the start date.");
  }
  if (requireFuture && startDate) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    if (startDate < startOfToday) throw new ApiError(400, "Start date cannot be in the past.");
  }
}

function assertOwner(trek, req) {
  if (!trek) throw new ApiError(404, "Trek not found.");
  if (String(trek.organizerEmail || "").toLowerCase() !== req.user.email) {
    throw new ApiError(403, "You can only manage your own treks.");
  }
}

// Add a new Trek (organizer only)
export const addTrek = async (req, res) => {
  const data = buildTrekData(req.body, { partial: false });
  assertValidDates(data.startDate, data.endDate, { requireFuture: true });

  const newTrek = await Trek.create({
    ...data,
    organizerEmail: req.user.email,
  });

  res.status(201).json({ message: "Trek added successfully!", trek: newTrek });
};

// Get active Treks (public, optional filters & pagination)
export const getAllTreks = async (req, res) => {
  const { search, difficulty, state, minPrice, maxPrice, sort = "newest", page, limit } = req.query;
  const filter = { isActive: true };

  if (search) {
    const rx = new RegExp(escapeRegex(String(search).trim().slice(0, 100)), "i");
    filter.$or = [{ trekName: rx }, { location: rx }, { state: rx }, { description: rx }];
  }
  if (difficulty && ["Easy", "Moderate", "Difficult", "Extreme"].includes(String(difficulty))) {
    filter.difficulty = String(difficulty);
  }
  if (state) filter.state = new RegExp(`^${escapeRegex(String(state).trim().slice(0, 100))}$`, "i");
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    const min = Number(minPrice);
    const max = Number(maxPrice);
    if (Number.isFinite(min)) filter.price.$gte = min;
    if (Number.isFinite(max)) filter.price.$lte = max;
  }

  const sortMap = {
    newest: { createdAt: -1 },
    "price-low": { price: 1 },
    "price-high": { price: -1 },
    date: { startDate: 1 },
  };

  let query = Trek.find(filter).sort(sortMap[sort] || sortMap.newest);
  const pageNum = Number(page);
  const limitNum = Number(limit);
  if (Number.isInteger(pageNum) && pageNum > 0 && Number.isInteger(limitNum) && limitNum > 0) {
    const safeLimit = Math.min(limitNum, 100);
    query = query.skip((pageNum - 1) * safeLimit).limit(safeLimit);
  } else if (Number.isInteger(limitNum) && limitNum > 0) {
    query = query.limit(Math.min(limitNum, 100));
  } else {
    // Always bound public listing responses.
    query = query.limit(100);
  }

  const treks = await query;
  res.status(200).json(treks);
};

// Get a single active trek by id (public)
export const getTrekById = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) throw new ApiError(400, "Invalid trek id.");
  const trek = await Trek.findOne({ _id: id, isActive: true });
  if (!trek) throw new ApiError(404, "Trek not found.");
  res.status(200).json(trek);
};

// Get treks of the logged-in organizer (no email param needed)
export const getMyTreks = async (req, res) => {
  const treks = await Trek.find({ organizerEmail: req.user.email, isActive: true }).sort({ createdAt: -1 });
  res.status(200).json(treks);
};

// Legacy endpoint: get treks by organizer email (owner only)
export const getOrganizerTreks = async (req, res) => {
  const email = String(req.params.email || "").trim().toLowerCase();
  if (!email) throw new ApiError(400, "Organizer email is required.");
  if (email !== req.user.email) throw new ApiError(403, "You can only view your own treks.");

  const treks = await Trek.find({ organizerEmail: req.user.email, isActive: true }).sort({ createdAt: -1 });
  res.status(200).json(treks);
};

// Remove a trek from listings (owner only, soft delete keeps booking history intact)
export const deleteTrek = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) throw new ApiError(400, "Invalid trek id.");
  const trek = await Trek.findById(id);
  assertOwner(trek, req);

  trek.isActive = false;
  await trek.save();
  res.status(200).json({
    message: "Trek removed successfully. Existing bookings remain available in your dashboard.",
  });
};

// Update/Edit a trek (owner only)
export const updateTrek = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) throw new ApiError(400, "Invalid trek id.");
  const trek = await Trek.findById(id);
  assertOwner(trek, req);

  const updates = buildTrekData(req.body, { partial: true });
  const startDate = updates.startDate || trek.startDate;
  const endDate = updates.endDate || trek.endDate;
  if (endDate < startDate) throw new ApiError(400, "End date cannot be before the start date.");

  Object.assign(trek, updates);
  await trek.save();

  res.status(200).json({ message: "Trek updated successfully.", trek });
};
