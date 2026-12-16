import {
  createFormHook,
  createFormHookContexts,
  formOptions,
} from "@tanstack/react-form";
import { createDefaultActivityFormValues } from "./schemas";

const { fieldContext, formContext } = createFormHookContexts();

export const { useAppForm: useActivityForm, withForm: withActivityForm } =
  createFormHook({
    fieldContext,
    formContext,
    fieldComponents: {},
    formComponents: {},
  });

export const activityFormOptions = formOptions({
  defaultValues: createDefaultActivityFormValues(),
});
