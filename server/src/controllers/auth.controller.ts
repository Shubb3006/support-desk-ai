
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";

import Tenant from "../models/Tenants";
import User from "../models/Users";

const registerSchema = z.object({
    companyName: z.string().trim().min(2).max(100),
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8).max(72),
});

const loginSchema = z.object({
    companySlug: z.string().trim().toLowerCase().min(1),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1).max(72),
})

export const registerCompany = async (
    req: Request,
    res: Response
): Promise<void> => {
    let createdTenantId: string | undefined;
    let createdUserId: string | undefined;

    try {

        const jwtSecret = process.env.JWT_SECRET;

        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not configured");
        }
        // 1. Validate request body
        const validation = registerSchema.safeParse(req.body);

        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid registration details",
                errors: validation.error.flatten().fieldErrors,
            });
            return;
        }

        const { companyName, name, email, password } = validation.data;

        // 2. Check whether email already exists
        // const existingUser = await User.findOne({ email });

        // if (existingUser) {
        //     res.status(409).json({
        //         success: false,
        //         message: "Email is already registered",
        //     });
        //     return;
        // }

        // 3. Generate company slug
        const slug = companyName
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");

        if (!slug) {
            res.status(400).json({
                success: false,
                message: "Invalid company name",
            });
            return;
        }

        // 4. Check whether company slug already exists
        const existingTenant = await Tenant.findOne({ slug });

        if (existingTenant) {
            res.status(409).json({
                success: false,
                message: "Company name is already registered",
            });
            return;
        }

        // 5. Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // 6. Create company
        const tenant = await Tenant.create({
            name: companyName,
            slug,
        });

        createdTenantId = tenant._id;

        // 7. Create first company admin
        const user = await User.create({
            tenantId: tenant._id,
            name,
            email,
            password: passwordHash,
            role: "admin",
        });

        createdUserId = user._id.toString();

        // 8. Generate JWT


        const token = jwt.sign(
            {
                userId: user._id.toString(),
                tenantId: tenant._id.toString(),
                role: user.role,
            },
            jwtSecret,
            {
                expiresIn: "1d",
            }
        );

        // 9. Send response
        res.status(201).json({
            success: true,
            message: "Company registered successfully",
            data: {
                tenant: {
                    id: tenant._id,
                    name: tenant.name,
                    slug: tenant.slug,
                },
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                },
                token,
            },
        });
    } catch (error) {
        // Clean up company if admin creation failed

        if (createdUserId) {
            await User.findByIdAndDelete(createdUserId).catch(() => null);
        }

        if (createdTenantId) {
            await Tenant.findByIdAndDelete(createdTenantId).catch(() => null);
        }

        console.error("Registration error:", error);

        res.status(500).json({
            success: false,
            message: "Something went wrong during registration",
        });
    }
};

export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const validation = loginSchema.safeParse(req.body);
        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid Login details",
                errors: validation.error.flatten().fieldErrors,
            });
            return;
        }

        const { email, password, companySlug } = validation.data
        const tenant = await Tenant.findOne({ slug: companySlug })

        if (!tenant) {
            res.status(403).json({
                success: false,
                message: "Invalid company, email or password",
            })
            return;
        }
        if (tenant.status !== "active") {
            res.status(403).json({
                success: false,
                message: "Tenant Is not active"
            })
            return;
        }


        const user = await User.findOne({ email, tenantId: tenant._id }).select("+password");
        if (!user) {
            res.status(401).json({
                success: false,
                message: "Invalid company, email or password",
            });
            return;
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            res.status(401).json({
                success: false,
                message: "Invalid company, email or password",
            });
            return;
        }

        // const tenantId = user.tenantId;



        const jwtSecret = process.env.JWT_SECRET;

        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not configured");
        }

        const token = jwt.sign(
            {
                userId: user._id.toString(),
                tenantId: tenant._id.toString(),
                role: user.role
            },
            jwtSecret,
            {
                expiresIn: "1d",
            }
        );

        res.status(200).json({
            success: true,
            message: "User logged in successfully",
            data: {
                tenant: {
                    id: tenant._id,
                    name: tenant.name,
                    slug: tenant.slug,
                },
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                },
                token,
            },
        });
    } catch (error) {
        // Clean up company if admin creation failed

        console.error("Login error:", error);

        res.status(500).json({
            success: false,
            message: "Something went wrong during login",
        });
    }
}

export const getMe = async (req: Request, res: Response) => {
    try {
        const user = await User.findById(req.auth?.userId)

        if (!user) {
            res.status(404).json({
                success: false,
                message: "User not found",
            });
            return;
        }

        const tenant = await Tenant.findById(user.tenantId);

        if (!tenant) {
            res.status(404).json({
                success: false,
                message: "Company not found",
            });
            return;
        }

        res.status(200).json({
            success: true,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
            company: {
                id: tenant._id,
                name: tenant.name,
                slug: tenant.slug,
            },
        });
    } catch (error) {
        console.error("Get me error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};
