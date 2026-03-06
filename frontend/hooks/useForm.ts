"use client";

import { useState, useCallback, useRef } from "react";
import type { ZodSchema, ZodError } from "zod";

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export interface UseFormReturn<T extends Record<string, unknown>> {
  values: T;
  errors: FieldErrors<T>;
  touched: Partial<Record<keyof T, boolean>>;
  isDirty: boolean;
  isSubmitting: boolean;
  setValue: <K extends keyof T>(field: K, value: T[K]) => void;
  setTouched: (field: keyof T) => void;
  validate: () => boolean;
  handleSubmit: (onSubmit: (values: T) => Promise<void> | void) => (e?: React.FormEvent) => void;
  reset: (newValues?: T) => void;
  setError: (field: keyof T, message: string) => void;
}

export function useForm<T extends Record<string, unknown>>(
  initialValues: T,
  schema?: ZodSchema<T>,
): UseFormReturn<T> {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<FieldErrors<T>>({});
  const [touched, setTouchedState] = useState<Partial<Record<keyof T, boolean>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const initialRef = useRef(initialValues);

  const isDirty = JSON.stringify(values) !== JSON.stringify(initialRef.current);

  const setValue = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    // Clear field error on change
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const setTouched = useCallback((field: keyof T) => {
    setTouchedState((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }, []);

  const setError = useCallback((field: keyof T, message: string) => {
    setErrors((prev) => ({ ...prev, [field]: message }));
  }, []);

  const validate = useCallback((): boolean => {
    if (!schema) return true;
    try {
      schema.parse(values);
      setErrors({});
      return true;
    } catch (err) {
      const zodError = err as ZodError;
      const fieldErrors: FieldErrors<T> = {};
      for (const issue of zodError.issues) {
        const field = issue.path[0] as keyof T;
        if (!fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      }
      setErrors(fieldErrors);
      return false;
    }
  }, [schema, values]);

  const handleSubmit = useCallback(
    (onSubmit: (values: T) => Promise<void> | void) =>
      async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!validate()) return;
        setIsSubmitting(true);
        try {
          await onSubmit(values);
        } finally {
          setIsSubmitting(false);
        }
      },
    [validate, values],
  );

  const reset = useCallback(
    (newValues?: T) => {
      const v = newValues || initialRef.current;
      setValues(v);
      setErrors({});
      setTouchedState({});
      if (newValues) initialRef.current = newValues;
    },
    [],
  );

  return {
    values,
    errors,
    touched,
    isDirty,
    isSubmitting,
    setValue,
    setTouched,
    validate,
    handleSubmit,
    reset,
    setError,
  };
}
