"use client";

import { useQuery } from "@tanstack/react-query";
import { DashboardModule } from "@/components/organisms/dashboard-navigation/types";
import { hrmsApi } from "./hrms-api";
import { RemoteConfigKey } from "./types/remote-config";

const EMPTY_VALUES: Record<string, unknown> = {};

export const MODULE_REMOTE_CONFIG_KEYS: Partial<Record<DashboardModule, RemoteConfigKey>> = {
  [DashboardModule.PEOPLE]: RemoteConfigKey.PEOPLE_MODULE_ENABLED,
  [DashboardModule.ATTENDANCE]: RemoteConfigKey.ATTENDANCE_MODULE_ENABLED,
  [DashboardModule.LEAVE_BALANCE]: RemoteConfigKey.ATTENDANCE_MODULE_ENABLED,
  [DashboardModule.SHIFTS]: RemoteConfigKey.SHIFTS_MODULE_ENABLED,
  [DashboardModule.REPORTS]: RemoteConfigKey.REPORTS_MODULE_ENABLED,
  [DashboardModule.PROJECTS]: RemoteConfigKey.PROJECTS_MODULE_ENABLED,
};

function createAccessors(values: Record<string, unknown>, version: number, isLoading: boolean) {
  const getBoolean = (key: RemoteConfigKey | string, fallback: boolean): boolean => {
    const value = values[key];
    return typeof value === "boolean" ? value : fallback;
  };

  return {
    version,
    values,
    isLoading,
    getBoolean,
    getString: (key: RemoteConfigKey | string, fallback: string): string => {
      const value = values[key];
      return typeof value === "string" ? value : fallback;
    },
    getNumber: (key: RemoteConfigKey | string, fallback: number): number => {
      const value = values[key];
      return typeof value === "number" && Number.isFinite(value) ? value : fallback;
    },
    getJson: <T,>(key: RemoteConfigKey | string, fallback: T): T => {
      return key in values ? (values[key] as T) : fallback;
    },
    isModuleEnabled: (module: DashboardModule): boolean => {
      const key = MODULE_REMOTE_CONFIG_KEYS[module];
      return key ? getBoolean(key, true) : true;
    },
  };
}

export function usePublicRemoteConfig(enabled = true) {
  const query = useQuery({
    queryKey: ["remote-config", "public"],
    queryFn: () => hrmsApi.publicRemoteConfig(),
    enabled,
    staleTime: 60_000,
    retry: 1,
  });

  return createAccessors(query.data?.values ?? EMPTY_VALUES, query.data?.version ?? 0, query.isLoading);
}

export function useRemoteConfig(enabled = true) {
  const query = useQuery({
    queryKey: ["remote-config", "client"],
    queryFn: () => hrmsApi.clientRemoteConfig(),
    enabled,
    staleTime: 60_000,
    retry: 1,
  });

  return createAccessors(query.data?.values ?? EMPTY_VALUES, query.data?.version ?? 0, query.isLoading);
}
