import { useMemo } from "react";
import { Popover } from "radix-ui";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudOff,
  CloudRain,
  CloudSnow,
  CloudSun,
  Compass,
  Droplets,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
  X,
} from "lucide-react";
import { useWeather } from "../../hooks/use-weather";
import { describeWeather, type WeatherIconType } from "../../lib/weather";
import { cachedDateTimeFormat } from "../../lib/time";

function WeatherIcon({
  type,
  size = 19,
  className,
}: {
  type: WeatherIconType;
  size?: number;
  className?: string;
}) {
  switch (type) {
    case "sun":
      return <Sun size={size} className={className} />;
    case "moon":
      return <Moon size={size} className={className} />;
    case "cloud-sun":
      return <CloudSun size={size} className={className} />;
    case "cloud-moon":
      return <CloudMoon size={size} className={className} />;
    case "cloud":
      return <Cloud size={size} className={className} />;
    case "fog":
      return <CloudFog size={size} className={className} />;
    case "drizzle":
      return <CloudDrizzle size={size} className={className} />;
    case "rain":
      return <CloudRain size={size} className={className} />;
    case "snow":
      return <CloudSnow size={size} className={className} />;
    case "storm":
      return <CloudLightning size={size} className={className} />;
    default:
      return <Cloud size={size} className={className} />;
  }
}

function formatObservedTime(observedAt: string): string {
  try {
    const date = new Date(observedAt);
    if (Number.isNaN(date.getTime())) return observedAt;
    return cachedDateTimeFormat("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return observedAt;
  }
}

export function WeatherWidget({
  fallbackCity,
  variant = "topbar",
}: {
  fallbackCity?: string;
  variant?: "topbar" | "hero";
}) {
  const { data, isLoading, isError, error, refetch, isFetching } = useWeather(fallbackCity);

  const weatherDesc = useMemo(() => {
    if (!data) return null;
    return describeWeather(data.code, data.isDay);
  }, [data]);

  const placeName = data?.place || fallbackCity?.trim() || "当前位置";
  const hasData = Boolean(data && weatherDesc);

  const triggerNode =
    variant === "hero" ? (
      <button
        type="button"
        className="hero-weather-trigger"
        aria-label={`查看${placeName}天气详情`}
        title={!hasData && isError ? error?.message || "天气不可用" : `${placeName}天气详情`}
      >
        <div className="hero-weather-top">
          <span className="hero-weather-kicker">
            <MapPin size={13} aria-hidden="true" />
            实时气象
          </span>
          <span className="hero-weather-hint">详情</span>
        </div>

        {hasData && data && weatherDesc ? (
          <>
            <div className="hero-weather-main">
              <div className="hero-weather-temp-group">
                <span className="hero-weather-temp">{Math.round(data.temperature)}°C</span>
                <div className="hero-weather-meta">
                  <span className="hero-weather-place">{data.place}</span>
                  <span className="hero-weather-desc">{weatherDesc.label}</span>
                </div>
              </div>
              <span className="hero-weather-icon-wrap" aria-hidden="true">
                <WeatherIcon type={weatherDesc.icon} size={28} />
              </span>
            </div>
            <div className="hero-weather-footer">
              <span className="hero-weather-stat">
                <Thermometer size={13} aria-hidden="true" />
                体感 {Math.round(data.apparentTemperature)}°C
              </span>
              <span className="hero-weather-stat">
                <Compass size={13} aria-hidden="true" />
                {Math.round(data.min)}° ~ {Math.round(data.max)}°C
              </span>
              <span className="hero-weather-stat">
                <Droplets size={13} aria-hidden="true" />
                湿度 {Math.round(data.humidity)}%
              </span>
            </div>
          </>
        ) : isLoading ? (
          <div className="hero-weather-main">
            <div className="hero-weather-temp-group">
              <span className="weather-skeleton-block hero-temp" />
              <div className="hero-weather-meta">
                <span className="hero-weather-place">{placeName}</span>
                <span className="hero-weather-desc">正在获取气象…</span>
              </div>
            </div>
            <span className="hero-weather-icon-wrap" aria-hidden="true">
              <Cloud size={26} className="weather-icon-loading" />
            </span>
          </div>
        ) : (
          <div className="hero-weather-main">
            <div className="hero-weather-temp-group">
              <div className="hero-weather-meta">
                <span className="hero-weather-place">{placeName}</span>
                <span className="hero-weather-desc">天气暂不可用 · 点击重试</span>
              </div>
            </div>
            <span className="hero-weather-icon-wrap" aria-hidden="true">
              <CloudOff size={24} />
            </span>
          </div>
        )}
      </button>
    ) : (
      <button
        type="button"
        className="weather-inline weather-trigger"
        aria-label={`${placeName}天气详情`}
        title={!hasData && isError ? error?.message || "天气不可用" : `${placeName}天气`}
      >
        {hasData && data && weatherDesc ? (
          <>
            <WeatherIcon type={weatherDesc.icon} size={18} className="weather-icon-active" />
            <span className="weather-place">{data.place}</span>
            <strong className="weather-temp">{Math.round(data.temperature)}°C</strong>
            <em className="weather-condition">{weatherDesc.label}</em>
          </>
        ) : isLoading ? (
          <>
            <Cloud size={18} className="weather-icon-loading" />
            <span className="weather-skeleton-pill">{placeName}</span>
            <em className="weather-skeleton-pill short">加载中</em>
          </>
        ) : (
          <>
            <CloudOff size={18} />
            <span className="weather-place">{placeName}</span>
            <em>不可用</em>
          </>
        )}
      </button>
    );

  return (
    <Popover.Root>
      <Popover.Trigger asChild>{triggerNode}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="weather-popover"
          side="bottom"
          align={variant === "hero" ? "end" : "center"}
          sideOffset={10}
          collisionPadding={12}
          aria-label="天气详情面板"
        >
          {hasData && data && weatherDesc ? (
            <div className="weather-popover-content">
              <div className="weather-hero">
                <div className="weather-hero-left">
                  <div className="weather-hero-temp">
                    <span className="weather-hero-degrees">{Math.round(data.temperature)}</span>
                    <span className="weather-hero-unit">°C</span>
                  </div>
                  <div className="weather-hero-meta">
                    <h4 className="weather-hero-place">{data.place}</h4>
                    <p className="weather-hero-desc">{weatherDesc.label}</p>
                  </div>
                </div>
                <div className="weather-hero-right">
                  <div className="weather-hero-icon-slot" aria-hidden="true">
                    <WeatherIcon type={weatherDesc.icon} size={28} />
                  </div>
                  <Popover.Close asChild>
                    <button type="button" className="icon-button subtle" aria-label="关闭天气详情">
                      <X size={16} />
                    </button>
                  </Popover.Close>
                </div>
              </div>

              <div className="weather-tiles-grid">
                <div className="weather-tile">
                  <div className="weather-tile-header">
                    <Thermometer size={14} className="weather-tile-icon" />
                    <span className="weather-tile-label">体感温度</span>
                  </div>
                  <strong className="weather-tile-value">{Math.round(data.apparentTemperature)}°C</strong>
                </div>

                <div className="weather-tile">
                  <div className="weather-tile-header">
                    <Droplets size={14} className="weather-tile-icon" />
                    <span className="weather-tile-label">相对湿度</span>
                  </div>
                  <strong className="weather-tile-value">{Math.round(data.humidity)}%</strong>
                </div>

                <div className="weather-tile">
                  <div className="weather-tile-header">
                    <Wind size={14} className="weather-tile-icon" />
                    <span className="weather-tile-label">风速</span>
                  </div>
                  <strong className="weather-tile-value">{Math.round(data.windSpeed)} km/h</strong>
                </div>

                <div className="weather-tile">
                  <div className="weather-tile-header">
                    <Compass size={14} className="weather-tile-icon" />
                    <span className="weather-tile-label">今日温差</span>
                  </div>
                  <strong className="weather-tile-value">
                    {Math.round(data.min)}° ~ {Math.round(data.max)}°C
                  </strong>
                </div>
              </div>

              {isError && (
                <div className="weather-refresh-error" role="alert">
                  <span className="weather-refresh-error-text">
                    刷新失败：{error?.message || "网络异常"}
                  </span>
                  <button
                    type="button"
                    className="weather-mini-retry"
                    onClick={() => void refetch()}
                    disabled={isFetching}
                  >
                    <RefreshCw size={12} className={isFetching ? "spin" : ""} /> 重试
                  </button>
                </div>
              )}

              <div className="weather-popover-footer">
                <span className="weather-source-text">
                  {data.source === "ip" ? "按 IP 定位" : "按设置城市"} · 观测 {formatObservedTime(data.observedAt)} · Open-Meteo
                </span>
                <button
                  type="button"
                  className="icon-button subtle weather-refresh-btn"
                  onClick={() => void refetch()}
                  disabled={isFetching}
                  title="刷新天气"
                  aria-label="刷新天气"
                >
                  <RefreshCw size={15} className={isFetching ? "spin" : ""} />
                </button>
              </div>
            </div>
          ) : isLoading ? (
            <div className="weather-skeleton-card" aria-label="天气数据加载中">
              <div className="popover-header-row">
                <span className="popover-header-title">实时天气</span>
                <Popover.Close asChild>
                  <button type="button" className="icon-button subtle" aria-label="关闭天气详情">
                    <X size={16} />
                  </button>
                </Popover.Close>
              </div>
              <div className="weather-skeleton-hero">
                <div className="weather-skeleton-block hero-temp" />
                <div className="weather-skeleton-block hero-icon" />
              </div>
              <div className="weather-tiles-grid">
                <div className="weather-tile skeleton"><div className="weather-skeleton-block" /></div>
                <div className="weather-tile skeleton"><div className="weather-skeleton-block" /></div>
                <div className="weather-tile skeleton"><div className="weather-skeleton-block" /></div>
                <div className="weather-tile skeleton"><div className="weather-skeleton-block" /></div>
              </div>
              <div className="weather-skeleton-block footer-line" />
            </div>
          ) : (
            <div className="weather-popover-error">
              <div className="popover-header-row" style={{ width: "100%" }}>
                <span className="popover-header-title">实时天气</span>
                <Popover.Close asChild>
                  <button type="button" className="icon-button subtle" aria-label="关闭天气详情">
                    <X size={16} />
                  </button>
                </Popover.Close>
              </div>
              <CloudOff size={28} />
              <p>{error?.message || "无法获取天气数据"}</p>
              <button
                type="button"
                className="primary-button weather-retry-btn"
                onClick={() => void refetch()}
                disabled={isFetching}
              >
                <RefreshCw size={14} className={isFetching ? "spin" : ""} /> 重新加载
              </button>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
