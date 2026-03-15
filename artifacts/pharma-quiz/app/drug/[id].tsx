import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useApp, Drug } from "@/context/AppContext";
import { Colors } from "@/constants/colors";

function InfoSection({ label, value, icon }: { label: string; value?: string | null; icon: string }) {
  if (!value) return null;
  return (
    <View style={styles.infoSection}>
      <View style={styles.infoHeader}>
        <Feather name={icon as any} size={14} color={Colors.textSecondary} />
        <Text style={styles.infoLabel}>{label}</Text>
      </View>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export default function DrugDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { drugs, ingredients, updateDrug, deleteDrug, createIngredient, searchDrugInfo, refetchAll } = useApp();

  const drug = drugs.find((d) => d.id === parseInt(id || "0"));
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const [brandName, setBrandName] = useState(drug?.brandName || "");
  const [drugGroup, setDrugGroup] = useState(drug?.drugGroup || "");
  const [indications, setIndications] = useState(drug?.indications || "");
  const [contraindications, setContraindications] = useState(drug?.contraindications || "");
  const [sideEffects, setSideEffects] = useState(drug?.sideEffects || "");
  const [mechanism, setMechanism] = useState(drug?.mechanism || "");
  const [notes, setNotes] = useState(drug?.notes || "");
  const [selectedIds, setSelectedIds] = useState<number[]>(drug?.activeIngredients.map((i) => i.id) || []);
  const [newIngredient, setNewIngredient] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 16;

  if (!drug) {
    return (
      <View style={[styles.container, { paddingTop: topPad }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>Drug not found</Text>
        </View>
      </View>
    );
  }

  const toggleIngredient = (iid: number) => {
    Haptics.selectionAsync();
    setSelectedIds((prev) => prev.includes(iid) ? prev.filter((x) => x !== iid) : [...prev, iid]);
  };

  const handleAddIngredient = async () => {
    const name = newIngredient.trim();
    if (!name) return;
    try {
      const ing = await createIngredient(name);
      setSelectedIds((prev) => [...prev, ing.id]);
      setNewIngredient("");
    } catch {}
  };

  const handleAISearch = async () => {
    setIsSearching(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const info = await searchDrugInfo(brandName, "brand");
      if (info.drugGroup) setDrugGroup(info.drugGroup);
      if (info.indications) setIndications(info.indications);
      if (info.contraindications) setContraindications(info.contraindications);
      if (info.sideEffects) setSideEffects(info.sideEffects);
      if (info.mechanism) setMechanism(info.mechanism);
      if (info.notes) setNotes(info.notes);
      if (info.activeIngredients && info.activeIngredients.length > 0) {
        for (const name of info.activeIngredients) {
          try {
            const ing = await createIngredient(name);
            setSelectedIds((prev) => [...new Set([...prev, ing.id])]);
          } catch {}
        }
        await refetchAll();
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Search Failed", "Could not retrieve drug information.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleSave = async () => {
    if (!brandName.trim()) {
      Alert.alert("Required", "Brand name cannot be empty");
      return;
    }
    setIsSaving(true);
    try {
      await updateDrug(drug.id, {
        brandName: brandName.trim(),
        drugGroup: drugGroup.trim() || undefined,
        indications: indications.trim() || undefined,
        contraindications: contraindications.trim() || undefined,
        sideEffects: sideEffects.trim() || undefined,
        mechanism: mechanism.trim() || undefined,
        notes: notes.trim() || undefined,
        activeIngredientIds: selectedIds,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsEditing(false);
    } catch {
      Alert.alert("Error", "Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert(
      "Delete Drug",
      `Remove ${drug.brandName} from your library?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteDrug(drug.id);
            router.back();
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.navBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.navBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.navTitle} numberOfLines={1}>{drug.brandName}</Text>
        <View style={styles.navActions}>
          {isEditing ? (
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={isSaving}>
              {isSaving ? (
                <ActivityIndicator size="small" color={Colors.textInverse} />
              ) : (
                <Text style={styles.saveBtnText}>Save</Text>
              )}
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity onPress={() => setIsEditing(true)} style={styles.navBtn}>
                <Feather name="edit-2" size={18} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete} style={styles.navBtn}>
                <Feather name="trash-2" size={18} color={Colors.error} />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {isEditing ? (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Brand Name</Text>
              <View style={styles.brandRow}>
                <TextInput
                  style={styles.input}
                  value={brandName}
                  onChangeText={setBrandName}
                  placeholder="Brand name..."
                  placeholderTextColor={Colors.textTertiary}
                />
                <TouchableOpacity style={[styles.aiBtn, isSearching && styles.aiBtnDisabled]} onPress={handleAISearch} disabled={isSearching}>
                  {isSearching ? (
                    <ActivityIndicator size="small" color={Colors.textInverse} />
                  ) : (
                    <MaterialCommunityIcons name="brain" size={16} color={Colors.textInverse} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Active Ingredients</Text>
              <View style={styles.addIngRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={newIngredient}
                  onChangeText={setNewIngredient}
                  placeholder="Add ingredient..."
                  placeholderTextColor={Colors.textTertiary}
                  returnKeyType="done"
                  onSubmitEditing={handleAddIngredient}
                />
                <TouchableOpacity style={styles.addIngBtn} onPress={handleAddIngredient}>
                  <Feather name="plus" size={18} color={Colors.textInverse} />
                </TouchableOpacity>
              </View>
              <View style={styles.chipList}>
                {ingredients.map((ing) => {
                  const sel = selectedIds.includes(ing.id);
                  return (
                    <TouchableOpacity key={ing.id} style={[styles.chip, sel && styles.chipSelected]} onPress={() => toggleIngredient(ing.id)}>
                      {sel && <Feather name="check" size={11} color={Colors.textInverse} style={{ marginRight: 3 }} />}
                      <Text style={[styles.chipText, sel && styles.chipTextSelected]}>{ing.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {[
              { label: "Drug Group", value: drugGroup, set: setDrugGroup },
              { label: "Indications", value: indications, set: setIndications, multi: true },
              { label: "Contraindications", value: contraindications, set: setContraindications, multi: true },
              { label: "Side Effects", value: sideEffects, set: setSideEffects, multi: true },
              { label: "Mechanism", value: mechanism, set: setMechanism, multi: true },
              { label: "Notes", value: notes, set: setNotes, multi: true },
            ].map(({ label, value, set, multi }) => (
              <View key={label} style={styles.section}>
                <Text style={styles.sectionLabel}>{label}</Text>
                <TextInput
                  style={[styles.input, multi && styles.inputMulti]}
                  value={value}
                  onChangeText={set}
                  placeholder={`Enter ${label.toLowerCase()}...`}
                  placeholderTextColor={Colors.textTertiary}
                  multiline={!!multi}
                  numberOfLines={multi ? 3 : 1}
                  textAlignVertical={multi ? "top" : "center"}
                />
              </View>
            ))}
          </>
        ) : (
          <>
            <View style={styles.heroCard}>
              <View style={styles.heroIcon}>
                <MaterialCommunityIcons name="pill" size={32} color={Colors.primary} />
              </View>
              <Text style={styles.heroName}>{drug.brandName}</Text>
              {drug.drugGroup ? (
                <View style={styles.groupBadge}>
                  <Text style={styles.groupBadgeText}>{drug.drugGroup}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Active Ingredients</Text>
              {drug.activeIngredients.length === 0 ? (
                <Text style={styles.emptyText}>No active ingredients added</Text>
              ) : (
                <View style={styles.chipList}>
                  {drug.activeIngredients.map((ing) => (
                    <View key={ing.id} style={[styles.chip, styles.chipSelected]}>
                      <Text style={styles.chipTextSelected}>{ing.name}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <InfoSection label="Indications / Uses" value={drug.indications} icon="activity" />
            <InfoSection label="Contraindications" value={drug.contraindications} icon="alert-triangle" />
            <InfoSection label="Side Effects" value={drug.sideEffects} icon="alert-circle" />
            <InfoSection label="Mechanism of Action" value={drug.mechanism} icon="zap" />
            <InfoSection label="Notes" value={drug.notes} icon="file-text" />

            {!drug.indications && !drug.contraindications && !drug.sideEffects && !drug.mechanism && (
              <View style={styles.aiHintBox}>
                <MaterialCommunityIcons name="brain" size={18} color={Colors.accent1} />
                <Text style={styles.aiHintText}>
                  Tap the edit button and use AI Search to auto-fill drug details
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  navBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  navTitle: {
    flex: 1,
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    textAlign: "center",
    marginHorizontal: 8,
  },
  navActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minWidth: 54,
    alignItems: "center",
  },
  saveBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textInverse,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  heroCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  heroName: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    textAlign: "center",
  },
  groupBadge: {
    marginTop: 8,
    backgroundColor: Colors.accent1Light,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  groupBadgeText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.accent1,
  },
  section: {
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  chipList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  chipTextSelected: {
    color: Colors.textInverse,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  infoSection: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  infoLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    lineHeight: 20,
  },
  aiHintBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.accent1Light,
    borderRadius: 12,
    padding: 14,
    marginTop: 4,
  },
  aiHintText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.accent1,
    lineHeight: 18,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    fontStyle: "italic",
  },
  brandRow: {
    flexDirection: "row",
    gap: 10,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  inputMulti: {
    minHeight: 80,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  aiBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: Colors.accent1,
    alignItems: "center",
    justifyContent: "center",
  },
  aiBtnDisabled: {
    opacity: 0.7,
  },
  addIngRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  addIngBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: Colors.success,
    alignItems: "center",
    justifyContent: "center",
  },
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  notFoundText: {
    fontSize: 18,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  backBtn: {
    padding: 16,
  },
});
