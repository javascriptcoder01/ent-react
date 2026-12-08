import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { hotelApi } from "@/api/services/management.api";
import Card from "@/components/common/Card";
import FormActions from "@/components/common/FormActions";
import ImageInput from "@/components/common/ImageInput";
import Input, { Select } from "@/components/common/Input";
import RepeatableRows from "@/components/common/RepeatableRows";
import StateCitySelect from "@/components/common/StateCitySelect";
import { useAction } from "@/hooks/useAction";
import { useForm } from "@/hooks/useForm";
import { getErrorMessage } from "@/utils/errorHandler";
import { parseJsonArray, toFormData, toFormValues } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { hotelSchema } from "@/validations/commonSchemas";

const EMPTY = { hotelName: "", state: "", city: "", location: "", starCategory: "", totalRooms: "", eventVenue: "", usp: "" };
const ROOM_FIELDS = [{ key: "type", placeholder: "Room Type" }, { key: "count", placeholder: "Count", type: "number" }];
const CONTACT_FIELDS = [{ key: "type", placeholder: "Type (e.g., Reception)" }, { key: "name", placeholder: "Name" }, { key: "number", placeholder: "Phone Number" }];
const STARS = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} Star${n > 1 ? "s" : ""}` }));
const VENUES = ["Hall", "Lawn", "Both", "Other"].map((v) => ({ value: v, label: v }));
const filled = (rows) => rows.filter((row) => Object.values(row).some((v) => String(v).trim()));

export default function HotelFormPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");
  const { values, setValues, errors, bind, check } = useForm(EMPTY);
  const [rooms, setRooms] = useState([{ type: "", count: "" }]);
  const [contacts, setContacts] = useState([{ type: "", name: "", number: "" }]);
  const [image, setImage] = useState(null);
  const [existingImage, setExistingImage] = useState(null);
  const [loaded, setLoaded] = useState(!id);
  const [run, saving] = useAction();

  useEffect(() => {
    if (!id) return;
    hotelApi
      .byId(id)
      .then((hotel) => {
        const record = toFormValues(EMPTY, hotel);
        setValues({ ...record, starCategory: String(record.starCategory) });
        setRooms(parseJsonArray(hotel.roomTypes));
        setContacts(parseJsonArray(hotel.contacts));
        setExistingImage(hotel.hotelImage);
        setLoaded(true);
      })
      .catch((error) => toast.error(getErrorMessage(error, "Error loading hotel")));
  }, [id, setValues]);

  const submit = async (event) => {
    event.preventDefault();
    if (!check(hotelSchema)) return;
    const formData = toFormData(values);
    formData.append("roomTypes", JSON.stringify(filled(rooms)));
    formData.append("contacts", JSON.stringify(filled(contacts)));
    if (image) formData.append("hotelImage", image);
    if (await run(() => hotelApi.save(id, formData), { success: (r) => r.message })) navigate("/management/hotels");
  };

  return (
    <Card title="Hotel Registration">
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <Input label="Hotel Name" required className="md:col-span-6" {...bind("hotelName")} />
          <StateCitySelect required state={values.state} city={values.city} errors={[errors.state, errors.city]} onChange={(next) => setValues((v) => ({ ...v, ...next }))} />
          <Input label="Location" required className="md:col-span-6" {...bind("location")} />
          <Select label="Star Category" required placeholder="Select" options={STARS} className="md:col-span-3" {...bind("starCategory")} />
          <Input label="Total No. of Rooms" required type="number" min="0" className="md:col-span-3" {...bind("totalRooms")} />
          <RepeatableRows label="Room Types & Count" addLabel="Add Room Type" rows={rooms} fields={ROOM_FIELDS} onChange={setRooms} className="md:col-span-6" />
          <Select label="Event Venue" placeholder="Select Venue" options={VENUES} className="md:col-span-6" {...bind("eventVenue")} />
          <Input label="Unique Selling Points (USP)" className="md:col-span-12" {...bind("usp")} />
          <RepeatableRows label="Point of Contact" addLabel="Add Contact" rows={contacts} fields={CONTACT_FIELDS} onChange={setContacts} className="md:col-span-8" />
          <ImageInput label="Hotel Image" className="md:col-span-4" existing={existingImage} onChange={setImage} />
        </div>
        <FormActions saving={saving || !loaded} backTo="/management/hotels" />
      </form>
    </Card>
  );
}
