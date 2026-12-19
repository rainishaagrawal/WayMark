import { Router } from "express";
import { verifyJWT } from "../middlewares/authMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { addExpenseSchema, splitExpenseSchema, settleExpenseSchema } from "../utils/validators.js";
import {
  addExpenseController,
  deleteExpenseController,
  splitExpenseController,
  settleExpenseController,
  getTripExpensesController,
  getMyTripExpensesController,
} from "../controllers/expenseController.js";

const router = Router();
router.use(verifyJWT);

router.post("/", validate(addExpenseSchema), addExpenseController);
router.delete("/:id", deleteExpenseController);
router.post("/split", validate(splitExpenseSchema), splitExpenseController);
router.post("/settle", validate(settleExpenseSchema), settleExpenseController);
router.get("/trip/:tripId", getTripExpensesController);
router.get("/trip/:tripId/mine", getMyTripExpensesController);

export default router;
