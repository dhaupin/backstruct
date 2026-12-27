# BACKSTRUCT: action-slot-growth - an old save is grown to ACTION_SLOT_COUNT on read
extends Resource
class_name CharacterData

const ACTION_SLOT_COUNT := 36

# Saves written before 1.0.0 carry eight slots; the bar pages 36, so reading one
# appends the empty slots instead of refusing the index.
func migrate(from_slots: int) -> int:
	return maxi(from_slots, ACTION_SLOT_COUNT)
