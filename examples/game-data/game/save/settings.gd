# BACKSTRUCT: music-volume-key - reads the pre-1.0.0 key with the new one's default
extends Resource

func read_volume(saved: Dictionary) -> float:
	if saved.has("music_volume"):
		return float(saved["music_volume"])
	return float(saved.get("audio", {}).get("music", 0.8))
