// Page ka data abhi nahi hai: error hai to wo, warna loader
import Loader from "@/components/common/Loader";
import { useAppSelector } from "@/hooks/useAppSelector";
import LoadError from "./LoadError";

export default function PageState({ keys }) {
  const failed = useAppSelector((state) => keys.some((key) => state.attendance.resources[key].error));
  return failed ? <LoadError keys={keys} /> : <Loader />;
}
