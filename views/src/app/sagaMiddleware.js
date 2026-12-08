import createSagaMiddleware from "redux-saga";
import { logger } from "@/utils/logger";

export const sagaMiddleware = createSagaMiddleware({
  onError: (error) => logger.error("[saga]", error),
});
