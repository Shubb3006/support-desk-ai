import { Request, Response } from "express";
import User from "../models/Users";
import Tenant from "../models/Tenants";
import z, { success } from "zod";
import bcrypt from "bcryptjs"
import mongoose from "mongoose";

const registerSchema = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8).max(72),
});

const updateUserSchema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    password: z.string().min(8).max(72).optional(),
}).refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field is required" }
);


export const createUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth?.tenantId;
        const tenant = await Tenant.findById(tenantId);

        if (!tenant || tenant.status !== "active") {
            res.status(403).json({
                status: false,
                message: "Company account is inactive or not found"
            })
            return;
        }
        const validation = registerSchema.safeParse(req.body);

        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid registration details",
                errors: validation.error.flatten().fieldErrors,
            });
            return;
        }

        const { name, email, password } = validation.data;


        const existingUser = await User.findOne({ email, tenantId });

        if (existingUser) {
            res.status(409).json({
                success: false,
                message: "Email is already registered",
            });
            return;
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const newUser = await User.create({
            tenantId,
            name,
            email,
            password: passwordHash,
            role: "agent"
        })



        // const token = jwt.sign(
        //     {
        //         userId: newUser._id.toString(),
        //         tenantId: tenant._id.toString(),
        //         role: newUser.role,
        //     },
        //     jwtSecret,
        //     {
        //         expiresIn: "1d",
        //     }
        // );
        res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: {
                tenant: {
                    id: tenant._id,
                    name: tenant.name,
                    slug: tenant.slug,
                },
                user: {
                    id: newUser._id,
                    name: newUser.name,
                    email: newUser.email,
                    role: newUser.role,
                },
                // token,
            },
        });


    } catch (error) {
        console.error("Create user error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}

export const getAllUSers = async (req: Request, res: Response): Promise<void> => {
    try {
        const tenantId = req.auth?.tenantId;
        if (!tenantId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            })
            return;
        }

        const users = await User.find({ tenantId }).select("-password").sort({ createdAt: -1 })
        res.status(200).json({
            success: true,
            message: "Users fetched",

            count: users.length,
            users

        })

    } catch (error) {
        console.error("Get all users error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}

export const updateUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const { userId } = req.params;
        const currentUserId = req.auth?.userId
        const tenantId = req.auth?.tenantId

        if (!mongoose.isValidObjectId(userId)) {
            res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
            return;
        }

        const validation = updateUserSchema.safeParse(req.body);
        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid update details",
                errors: validation.error.flatten().fieldErrors,
            });
            return;
        }

        const { name, email, password } = validation.data;

        const targetUser = await User.findOne({ _id: userId, tenantId });

        if (!targetUser) {
            res.status(404).json({
                success: false,
                message: "User not found in your company",
            });
            return;
        }

        const isSelf = targetUser._id.toString() === currentUserId;

        if (targetUser.role !== "agent" && !isSelf) {
            res.status(403).json({
                success: false,
                message: "You can only update agents or your own account",
            });
            return;
        }

        if (email) {
            const existingUser = await User.findOne({
                email,
                tenantId,
                _id: { $ne: targetUser._id }
            })

            if (existingUser) {
                res.status(409).json({
                    success: false,
                    message: "Email is already registered",
                })

                return;
            }

            targetUser.email = email
        }

        if (name) {
            targetUser.name = name;
        }

        if (password) {
            targetUser.password = await bcrypt.hash(password, 12);
        }


        await targetUser.save();

        res.status(200).json({
            success: true,
            message: "User updated successfully",
            user: {
                id: targetUser._id,
                name: targetUser.name,
                email: targetUser.email,
                role: targetUser.role,
            },
        });

    } catch (error) {
        console.error("Update user error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}

export const deleteUser = async (req: Request, res: Response): Promise<void> => {
    try {
        const { tenantId, userId: currentUserId } = req.auth!;
        const { userId } = req.params;

        if (!mongoose.isValidObjectId(userId)) {
            res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
            return;
        }

        if (userId === currentUserId) {
            res.status(400).json({
                success: false,
                message: "You cannot delete your own account",
            });
            return;
        }

        const targetUser = await User.findOne({ _id: userId, tenantId });
        if (!targetUser) {
            res.status(404).json({
                success: false,
                message: "User not found in your company",
            });
            return;
        }

        if (targetUser.role !== "agent") {
            res.status(403).json({
                success: false,
                message: "Only agents can be deleted",
            });
            return;
        }

        await User.deleteOne({ _id: targetUser._id, tenantId });

        res.status(200).json({
            success: true,
            message: "User deleted successfully",
        });
    } catch (error) {
        console.error("Delete user error:", error);
        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};