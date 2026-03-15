import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useApp, ActiveIngredient, DrugInfo } from "@/context/AppContext";
import { Colors } from "@/constants/colors";

function InfoField({ label, value, onChangeText, placeholder, multiline = false }: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.fieldInput, multiline && styles.fieldInputMulti]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || `Enter ${label.toLowerCase()}...`}
        placeholderTextColor={Colors.textTertiary}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        textAlignVertical={multiline ? "top" : "center"}
      />
    </View>
  );
}

export default function AddDrugScreen() {
  const insets = useSafeAreaInsets();
  const { createDrug, createIngredient, ingredients, searchDrugInfo, refetchAll } = useApp();

  const [brandName, setBrandName] = useState("");
  const [drugGroup, setDrugGroup] = useState("");
  const [indications, setIndications] = useState("");
  const [contraindications, setContraindications] = useState("");
  const [sideEffects, setSideEffects] = useState("");
  const [mechanism, setMechanism] = useState("");
  const [notes, setNotes] = useState("");

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [newIngredient, setNewIngredient] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const toggleIngredient = useCallback((id: number) => {
    Haptics.selectionAsync();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const handleAddIngredient = useCallback(async () => {
    const name = newIngredient.trim();
    if (!name) return;
    try {
      const ing = await createIngredient(name);
      setSelectedIds((prev) => [...prev, ing.id]);
      setNewIngredient("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert("Error", "Failed to add ingredient");
    }
  }, [newIngredient, createIngredient]);

  const handleAISearch = useCallback(async () => {
    const q = brandName.trim();
    if (!q) {
      Alert.alert("Enter a brand name first", "Type the drug brand name before searching");
      return;
    }
    setIsSearching(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const info: DrugInfo = await searchDrugInfo(q, "brand");
      if (info.drugGroup) setDrugGroup(info.drugGroup);
      if (info.indications) setIndications(info.indications);
      if (info.contraindications) setContraindications(info.contraindications);
      if (info.sideEffects) setSideEffects(info.sideEffects);
      if (info.mechanism) setMechanism(info.mechanism);
      if (info.notes) setNotes(info.notes);

      // Auto-create and select AI-suggested ingredients
      if (info.activeIngredients && info.activeIngredients.length > 0) {
        const newIds: number[] = [];
        for (const ingName of info.activeIngredients) {
          try {
            const ing = await createIngredient(ingName);
            newIds.push(ing.id);
          } catch {}
        }
        if (newIds.length > 0) {
          setSelectedIds((prev) => [...new Set([...prev, ...newIds])]);
          await refetchAll();
        }
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("AI Search Complete", "Drug information has been filled in. Review and adjust as needed.");
    } catch (e) {
      Alert.alert("Search Failed", "Could not retrieve drug information. Please try again.");
    } finally {
      setIsSearching(false);
    }
  }, [brandName, searchDrugInfo, createIngredient, refetchAll]);

  const handleSave = useCallback(async () => {
    if (!brandName.trim()) {
      Alert.alert("Required", "Please enter a brand name");
      return;
    }
    setIsSaving(true);
    try {
      await createDrug({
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
      router.back();
    } catch (e) {
      Alert.alert("Error", "Failed to save drug");
    } finally {
      setIsSaving(false);
    }
  }, [brandName, drugGroup, indications, contraindications, sideEffects, mechanism, notes, selectedIds, createDrug]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 16;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[styles.container, { paddingTop: topPad }]}>
        <View style={styles.navBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.navBtn}>
            <Feather name="x" size={22} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.navTitle}>Add Drug</Text>
          <TouchableOpacity
            style={[styles.saveBtn, isSaving && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={Colors.textInverse} />
            ) : (
              <Text style={styles.saveBtnText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand Name + AI Search */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Brand Name</Text>
            <View style={styles.brandRow}>
              <TextInput
                style={styles.brandInput}
                value={brandName}
                onChangeText={setBrandName}
                placeholder="e.g. Amoxil, Panadol..."
                placeholderTextColor={Colors.textTertiary}
                autoFocus
                returnKeyType="search"
                onSubmitEditing={handleAISearch}
              />
              <TouchableOpacity
                style={[styles.searchBtn, isSearching && styles.searchBtnDisabled]}
                onPress={handleAISearch}
                disabled={isSearching}
              >
                {isSearching ? (
                  <ActivityIndicator size="small" color={Colors.textInverse} />
                ) : (
                  <>
                    <MaterialCommunityIcons name="brain" size={16} color={Colors.textInverse} />
                    <Text style={styles.searchBtnText}>Search</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
            <Text style={styles.searchHint}>
              Tap Search to auto-fill drug info using AI
            </Text>
          </View>

          {/* Active Ingredients */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Active Ingredients</Text>
            <View style={styles.addIngredientRow}>
              <TextInput
                style={styles.ingInput}
                value={newIngredient}
                onChangeText={setNewIngredient}
                placeholder="Type to add new ingredient..."
                placeholderTextColor={Colors.textTertiary}
                returnKeyType="done"
                onSubmitEditing={handleAddIngredient}
              />
              <TouchableOpacity style={styles.addIngBtn} onPress={handleAddIngredient}>
                <Feather name="plus" size={18} color={Colors.textInverse} />
              </TouchableOpacity>
            </View>
            <View style={styles.ingredientList}>
              {ingredients.length === 0 ? (
                <Text style={styles.noIngText}>No ingredients yet. Add one above.</Text>
              ) : (
                ingredients.map((ing) => {
                  const selected = selectedIds.includes(ing.id);
                  return (
                    <TouchableOpacity
                      key={ing.id}
                      style={[styles.ingChip, selected && styles.ingChipSelected]}
                      onPress={() => toggleIngredient(ing.id)}
                    >
                      {selected && (
                        <Feather name="check" size={12} color={Colors.textInverse} style={{ marginRight: 4 }} />
                      )}
                      <Text style={[styles.ingChipText, selected && styles.ingChipTextSelected]}>
                        {ing.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>

          {/* Drug Details */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Drug Details (AI auto-fill)</Text>
            <InfoField label="Drug Group / Class" value={drugGroup} onChangeText={setDrugGroup} placeholder="e.g. Penicillin, Beta-blocker..." />
            <InfoField label="Indications / Uses" value={indications} onChangeText={setIndications} multiline />
            <InfoField label="Contraindications" value={contraindications} onChangeText={setContraindications} multiline />
            <InfoField label="Side Effects" value={sideEffects} onChangeText={setSideEffects} multiline />
            <InfoField label="Mechanism of Action" value={mechanism} onChangeText={setMechanism} multiline />
            <InfoField label="Notes" value={notes} onChangeText={setNotes} multiline />
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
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
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  navTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minWidth: 60,
    alignItems: "center",
  },
  saveBtnDisabled: {
    opacity: 0.7,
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
    gap: 4,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  brandRow: {
    flexDirection: "row",
    gap: 10,
  },
  brandInput: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.accent1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  searchBtnDisabled: {
    opacity: 0.7,
  },
  searchBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textInverse,
  },
  searchHint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    marginTop: 6,
  },
  addIngredientRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  ingInput: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  addIngBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: Colors.success,
    alignItems: "center",
    justifyContent: "center",
  },
  ingredientList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  ingChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  ingChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  ingChipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  ingChipTextSelected: {
    color: Colors.textInverse,
  },
  noIngText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
  },
  field: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
    marginBottom: 6,
  },
  fieldInput: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  fieldInputMulti: {
    minHeight: 80,
    paddingTop: 12,
  },
});
