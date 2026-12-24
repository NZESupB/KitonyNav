import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CircleHelp } from "lucide-react";
import { updateSettings } from "../../api";
import { ClockDateWidget } from "../../components/clock/ClockDateWidget";
import { ClockSettings } from "../../components/clock/ClockSettings";
import { SearchEngineSelect } from "../../components/search/SearchEngineSelect";
import { FormControlsDisabled, ThemedSelect } from "../../components/ui/ThemedSelect";
import { clockStyles, dateStyles, normalizeAppearance } from "../../lib/appearance";
import { useUIStore, type Theme } from "../../stores/ui-store";
import type { BootstrapData } from "../../data";
import type { AdminFeedback } from "./types";

export function SettingsPanel({
  data,
  onFeedback,
  onDirtyChange,
}: {
  data: BootstrapData;
  onFeedback?: (feedback: AdminFeedback) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const personalTheme = useUIStore((state) => state.theme);

  const initialAppearance = useMemo(
    () => normalizeAppearance(data.settings.appearance),
    [data.settings.appearance],
  );

  const [brandName, setBrandName] = useState(data.brand.name);
  const [brandDescription, setBrandDescription] = useState(data.brand.description);
  const [defaultEngine, setDefaultEngine] = useState(data.settings.defaultEngine);
  const [weatherLocation, setWeatherLocation] = useState(data.settings.weatherLocation);
  const [timezone, setTimezone] = useState(data.settings.timezone);
  const [appearance, setAppearance] = useState(initialAppearance);
  const [saveError, setSaveError] = useState("");

  const dirty =
    brandName !== data.brand.name ||
    brandDescription !== data.brand.description ||
    defaultEngine !== data.settings.defaultEngine ||
    weatherLocation !== data.settings.weatherLocation ||
    timezone !== data.settings.timezone ||
    appearance.theme !== initialAppearance.theme ||
    appearance.clockStyle !== initialAppearance.clockStyle ||
    appearance.clock24Hour !== initialAppearance.clock24Hour ||
    appearance.clockSeconds !== initialAppearance.clockSeconds ||
    appearance.clockColor !== initialAppearance.clockColor ||
    appearance.clockSpeed !== initialAppearance.clockSpeed ||
    appearance.dateStyle !== initialAppearance.dateStyle;

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  const mutation = useMutation({
    mutationFn: updateSettings,
    onSuccess: () => {
      setSaveError("");
      onFeedback?.({ kind: "success", message: "外观设置已保存" });
      void queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
    },
    onError: (error: Error) => {
      const msg = error.message || "保存设置失败";
      setSaveError(msg);
      onFeedback?.({ kind: "error", message: msg });
    },
  });

  const clockStyleLabel =
    clockStyles.find((item) => item.value === appearance.clockStyle)?.label ?? appearance.clockStyle;
  const dateStyleLabel =
    dateStyles.find((item) => item.value === appearance.dateStyle)?.label ?? appearance.dateStyle;

  return (
    <FormControlsDisabled.Provider value={mutation.isPending}>
      <div className="settings-layout">
        <section className="settings-form">
          <fieldset className="admin-fields" disabled={mutation.isPending} aria-busy={mutation.isPending}>
            <div className="section-title">
              <div>
                <span className="eyebrow">站点偏好</span>
                <h2>外观与默认值</h2>
              </div>
              <button
                type="button"
                className="primary-button"
                onClick={() =>
                  mutation.mutate({
                    brandName,
                    brandDescription,
                    defaultEngine,
                    weatherLocation,
                    timezone,
                    ...appearance,
                  })
                }
                disabled={mutation.isPending}
              >
                <span className="btn-async-slot">
                  <span data-hidden={mutation.isPending ? "true" : undefined} aria-hidden={mutation.isPending}>
                    <Check size={16} aria-hidden="true" /> 保存设置
                  </span>
                  <span data-hidden={!mutation.isPending ? "true" : undefined} aria-hidden={!mutation.isPending}>保存中…</span>
                </span>
              </button>
            </div>
            <div className="settings-grid">
              <label>
                站点名称
                <input
                  value={brandName}
                  onChange={(event) => setBrandName(event.target.value)}
                />
              </label>
              <label>
                默认搜索引擎
                <SearchEngineSelect
                  value={defaultEngine}
                  onValueChange={setDefaultEngine}
                />
              </label>
              <label>
                备用天气城市
                <input
                  value={weatherLocation}
                  onChange={(event) => setWeatherLocation(event.target.value)}
                />
                <small className="form-help">
                  优先按访问者 IP 定位；定位失败时使用此城市
                </small>
              </label>
              <label>
                默认时区
                <input
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                />
              </label>
              <label className="settings-wide">
                站点说明
                <input
                  value={brandDescription}
                  onChange={(event) => setBrandDescription(event.target.value)}
                  placeholder="展示在主页指挥舱标题旁，可留空"
                />
              </label>
              <label>
                主题默认值
                <ThemedSelect
                  aria-label="主题默认值"
                  value={appearance.theme}
                  onValueChange={(value) =>
                    setAppearance({ ...appearance, theme: value as Theme })
                  }
                  options={[
                    { value: "system", label: "跟随系统" },
                    { value: "light", label: "浅色" },
                    { value: "dark", label: "深色" },
                  ]}
                />
                {personalTheme && (
                  <small className="form-help">
                    当前浏览器已设置个人主题覆盖（{personalTheme === "system" ? "跟随系统" : personalTheme === "light" ? "浅色" : "深色"}），优先于站点默认值
                  </small>
                )}
              </label>
            </div>
            <ClockSettings
              appearance={appearance}
              onChange={setAppearance}
            />
          </fieldset>

          {saveError && (
            <p className="settings-error" role="alert">
              {saveError}
            </p>
          )}
          <div className="settings-note">
            <CircleHelp size={17} aria-hidden="true" />
            <span>
              时区使用 IANA 名称（如 Asia/Shanghai）；预览使用与主页指挥舱相同的时钟与历法渲染器，未保存前不会修改公开站点配置。
            </span>
          </div>
        </section>

        <aside className="settings-preview-card" aria-label="指挥舱时钟实时预览">
          <span className="eyebrow">实时预览</span>
          <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "17px" }}>
            {brandName || "KitonyNav"}
          </h3>
          {brandDescription && (
            <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: "var(--fs-meta)" }}>
              {brandDescription}
            </p>
          )}
          <div className="settings-preview-stage">
            <ClockDateWidget appearance={appearance} timezone={timezone} variant="hero" />
          </div>
          <div className="settings-preview-meta">
            <span>{clockStyleLabel} · {dateStyleLabel}</span>
            <span>{timezone || "系统时区"}</span>
          </div>
        </aside>
      </div>
    </FormControlsDisabled.Provider>
  );
}
