import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "./store";

// Same as useDispatch, but it knows about our thunks (like fetchMe)
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();

// Same as useSelector, but it knows our state shape: { auth: { user, company, status } }
export const useAppSelector = useSelector.withTypes<RootState>();