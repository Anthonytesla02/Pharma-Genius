import { Router, type IRouter } from "express";
import healthRouter from "./health";
import drugsRouter from "./drugs";
import aiRouter from "./ai";

const router: IRouter = Router();

router.use(healthRouter);
router.use(drugsRouter);
router.use(aiRouter);

export default router;
