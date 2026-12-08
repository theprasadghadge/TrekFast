import Trek from "../model/Trek.js";

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Add a new Trek (Organizer)
export const addTrek = async (req, res) => {
  try {
    const {
      trekName,
      location,
      state,
      description,
      difficulty,
      duration,
      distance,
      altitude,
      startingPoint,
      endingPoint,
      startDate,
      endDate,
      meetingTime,
      maxParticipants,
      price,
      includes,
      excludes,
      organizerName,
      organizerEmail,
      organizerPhone,
      imageUrl,
    } = req.body;

    const newTrek = new Trek({
      trekName,
      location,
      state,
      description,
      difficulty,
      duration,
      distance,
      altitude,
      startingPoint,
      endingPoint,
      startDate,
      endDate,
      meetingTime,
      maxParticipants,
      price,
      includes,
      excludes,
      organizerName,
      // Trust the JWT identity over whatever the client sent.
      organizerEmail: (req.user?.email || organizerEmail || "").trim().toLowerCase(),
      organizerPhone,
      imageUrl,
    });

    await newTrek.save();

    res.status(201).json({ message: "Trek added successfully!", trek: newTrek });
  } catch (err) {
    console.error("Add Trek Error:", err);
    res.status(500).json({ message: "Server error. Could not add trek." });
  }
};

// Get all active Treks (Trekker view)
export const getAllTreks = async (req, res) => {
  try {
    const treks = await Trek.find({ isActive: true }).sort({ createdAt: -1 });
    res.status(200).json(treks);
  } catch (err) {
    console.error("Get Treks Error:", err);
    res.status(500).json({ message: "Server error. Could not fetch treks." });
  }
};

// Get treks by organizer email (case-insensitive)
export const getOrganizerTreks = async (req, res) => {
  try {
    const email = String(req.params.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ message: "Organizer email is required." });

    const treks = await Trek.find({
      organizerEmail: { $regex: new RegExp(`^${escapeRegex(email)}$`, "i") },
    }).sort({ createdAt: -1 });

    res.status(200).json(treks);
  } catch (err) {
    console.error("Get Organizer Treks Error:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// Delete a trek (owner only)
export const deleteTrek = async (req, res) => {
  try {
    const { id } = req.params;
    const trek = await Trek.findById(id);
    if (!trek) return res.status(404).json({ message: "Trek not found." });

    if (
      req.user?.userType === "organizer" &&
      String(trek.organizerEmail || "").toLowerCase() !==
        String(req.user.email || "").toLowerCase()
    ) {
      return res.status(403).json({ message: "You can only delete your own treks." });
    }

    await Trek.findByIdAndDelete(id);
    res.status(200).json({ message: "Trek deleted successfully." });
  } catch (err) {
    console.error("Delete Trek Error:", err);
    res.status(500).json({ message: "Server error." });
  }
};

// Update/Edit a trek (owner only)
export const updateTrek = async (req, res) => {
  try {
    const { id } = req.params;
    const trek = await Trek.findById(id);
    if (!trek) return res.status(404).json({ message: "Trek not found." });

    if (
      req.user?.userType === "organizer" &&
      String(trek.organizerEmail || "").toLowerCase() !==
        String(req.user.email || "").toLowerCase()
    ) {
      return res.status(403).json({ message: "You can only edit your own treks." });
    }

    // Never allow the owner to be changed through the edit form.
    const updates = { ...req.body };
    delete updates.organizerEmail;
    delete updates._id;

    const updatedTrek = await Trek.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });
    res.status(200).json({ message: "Trek updated successfully.", trek: updatedTrek });
  } catch (err) {
    console.error("Update Trek Error:", err);
    res.status(500).json({ message: "Server error. Could not update trek." });
  }
};
