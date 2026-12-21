import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import User from "../models/Users";
import Tenant from "../models/Tenants";

interface JwtPayload {
    userId: string;
    tenantId: string;
    role: "admin" | "agent" | "super_admin";
}

export interface AuthenticatedUser {
    userId: string;
    tenantId: string;
    role: "admin" | "agent" | "super_admin";
}

declare global {
    namespace Express {
        interface Request {
            auth?: AuthenticatedUser;
        }
    }
}


const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            res.status(401).json({
                success: false,
                message: "Authorization token is required",
            });
            return;
        }

        const token = authHeader.split(" ")[1];
        const jwtSecret = process.env.JWT_SECRET;

        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not configured");
        }

        let decoded: string | jwt.JwtPayload;

        try {
            decoded = jwt.verify(token, jwtSecret)
        } catch (error) {
            res.status(401).json({
                success: false,
                message: "Invalid or expired token",
            });
            return;
        }


        if (typeof decoded === "string" ||
            typeof decoded.userId !== "string" ||
            typeof decoded.tenantId !== "string"
        ) {
            res.status(401).json({
                success: false,
                message: "Invalid token payload",
            })
            return;
        }

        const payload = decoded as jwt.JwtPayload & JwtPayload;


        const user = await User.findOne({
            _id: payload.userId,
            tenantId: payload.tenantId
        })

        if (!user) {
            res.status(401).json({
                success: false,
                message: "User not found or unauthorized",
            });
            return;
        }

        const tenant = await Tenant.findById(user.tenantId)
        if (!tenant || tenant.status !== "active") {
            res.status(403).json({
                success: false,
                message: "Company account is inactive",
            });
            return;
        }

        req.auth = {
            userId: user._id.toString(),
            tenantId: user.tenantId.toString(),
            role: user.role,
        }

        next();

    } catch (error) {
        console.error("Authentication middleware error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}


export default authMiddleware;