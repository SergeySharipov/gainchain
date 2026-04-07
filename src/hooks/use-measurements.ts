"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export type MeasurementPoint = {
  date: string;
  value: number;
  unit: string;
};

export type MeasurementsData = {
  weight?: MeasurementPoint[];
  biceps?: MeasurementPoint[];
  chest?: MeasurementPoint[];
  waist?: MeasurementPoint[];
};

export function useMeasurements() {
  return useQuery<MeasurementsData>({
    queryKey: ["measurements"],
    queryFn: () => apiFetch("/api/measurements"),
  });
}
