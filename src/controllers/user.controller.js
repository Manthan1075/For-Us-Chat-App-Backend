import { User } from "../models/user.model.js";
import { Message } from "../models/message.model.js";
import { uploadImage } from "../utils/imagekit.js";

export const createUser = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required.",
      });
    }

    const existingUser = await User.findOne({ username });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Username already exists.",
      });
    }

    const newUser = await User.create({ username, password });

    return res.status(201).json({
      success: true,
      message: "User created successfully.",
      user: newUser,
    });
  } catch (error) {
    console.error("Error creating user:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while creating the user.",
      error: error.message,
    });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required.",
      });
    }

    const user = await User.findOne({ username, password });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User logged in successfully.",
      user: user,
    });
  } catch (error) {
    console.error("Error While Login User :", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while logging in the user.",
      error: error.message,
    });
  }
};

export const getUserProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }
    const user = await User.findById(userId).select("-password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }
    return res.status(200).json({
      success: true,
      user: user,
    });
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching the user profile.",
      error: error.message,
    });
  }
};

export const updateUserProfile = async (req, res) => {
  try {
    const { username, bio } = req.body;
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    let profilePhotoBuffer = null;
    if (req.file && req.file.buffer) {
      profilePhotoBuffer = req.file.buffer;
    }

    if (!username && !profilePhotoBuffer && !bio) {
      return res.status(400).json({
        success: false,
        message:
          "At least one field (username, profilePhoto, bio) is required to update.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (username) {
      const existingUsername = await User.findOne({ username });
      if (existingUsername && existingUsername._id.toString() !== userId) {
        return res.status(409).json({
          success: false,
          message: "Username already exists.",
        });
      }
      user.username = username;
    }

    if (bio) {
      user.bio = bio;
    }

    if (profilePhotoBuffer) {
      const updatedProfilePhoto = await uploadImage(profilePhotoBuffer, "profile_photos");
      if (!updatedProfilePhoto || !updatedProfilePhoto.url) {
        return res.status(500).json({
          success: false,
          message: "Failed to upload profile photo.",
        });
      }
      user.profilePhoto = updatedProfilePhoto.url;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User profile updated successfully.",
      user: user,
    });
  } catch (error) {
    console.error("Error While Updating User Profile ::", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while updating the user profile.",
      error: error.message,
    });
  }
};

export const toggleNotification = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.isNotificationOn = !user.isNotificationOn;
    await user.save();
    return res.status(200).json({
      success: true,
      message: `Notifications have been ${user.isNotificationOn ? "enabled" : "disabled"
        }.`,
      isNotificationOn: user.isNotificationOn,
    });
  } catch (error) {
    console.error("Error While Toggling Notification ::", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while toggling notifications.",
      error: error.message,
    });
  }
};

export const updateLastSeen = async (req, res) => {
  try {
    const userId = req.user.id;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.lastSeen = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Last seen updated successfully.",
      lastSeen: user.lastSeen,
    });
  } catch (error) {
    console.error("Error While Updating Last Seen ::", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while updating last seen.",
      error: error.message,
    });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const user = await User.findByIdAndDelete(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
      user: user,
    });
  } catch (error) {
    console.error("Error While Deleting User ::", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while deleting the user.",
      error: error.message,
    });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.password !== oldPassword) {
      return res.status(401).json({
        success: false,
        message: "Old password is incorrect.",
      });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully.",
      user,
    });
  } catch (error) {
    console.error("Error While Change Password ::", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while changing the password.",
      error: error.message,
    });
  }
};

export const getAllUsers = async (req, res) => {
  try {
    const myId = req.user._id;

    const users = await User.aggregate([
      {
        $match: {
          _id: { $ne: myId }
        }
      },
      {
        $lookup: {
          from: "messages",
          localField: "_id",
          foreignField: "sender",
          as: "messagesFromUser",
          pipeline: [
            {
              $match: {
                receiver: myId,
                isSeen: false,
                isDeleted: false
              }
            }
          ]
        }
      },
      {
        $addFields: {
          unreadCount: { $size: "$messagesFromUser" }
        }
      },
      {
        $project: {
          password: 0,
          messagesFromUser: 0
        }
      },
      { $sort: { username: 1 } }
    ]);

    return res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      users
    });
  } catch (error) {
    console.error("Error fetching all users:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching all users.",
      error: error.message,
    });
  }
};

