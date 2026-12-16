import { useEditActivity } from "../../../data/mutations";
import {
  toActivityRecordServer,
  type DetailedActivityFormValues,
} from "../../forms/schemas";

export const useEditActivityFormSubmit = (id: string) => {
  const mutation = useEditActivity();
  const { isError, isSuccess, isPending } = mutation;

  const onSubmit = (values: DetailedActivityFormValues) => {
    if (isPending) return;
    mutation.mutate({ id, record: toActivityRecordServer(values) });
  };

  return {
    onSubmit,
    isError,
    isSuccess,
    isPending,
    error: mutation.error,
    reset: mutation.reset,
  };
};
