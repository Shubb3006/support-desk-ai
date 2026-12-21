import { NextFunction, Request, Response } from "express";

type userRole = "admin" | "agent" | "super_admin";


const authorizeRoles = (...allowedRoles: userRole[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (!req.auth) {
            res.status(401).json({
                success: false,
                message: "Authentication required",
            });
            return;
        }

        if (!allowedRoles.includes(req.auth.role)) {
            res.status(403).json({
                success: false,
                message: "You are not authorized to perform this action",
            })

            return;
        }

        next();
    }
}

export default authorizeRoles