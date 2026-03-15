import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useApp } from "@/context/AppContext";
import { Colors } from "@/constants/colors";

interface ModeCardProps {
  title: string;
  description: string;
  icon: string;
  color: string;
  bgColor: string;
  onPress: () => void;
  disabled?: boolean;
}

function ModeCard({ title, description, icon, color, bgColor, onPress, disabled }: ModeCardProps) {
  return (
    <TouchableOpacity
      style={[styles.modeCard, disabled && styles.modeCardDisabled]}
      onPress={onPress}
      activeOpacity={0.75}
      disabled={disabled}
    >
      <View style={[styles.modeIcon, { backgroundColor: bgColor }]}>
        <MaterialCommunityIcons name={icon as any} size={28} color={color} />
      </View>
      <View style={styles.modeContent}>
        <Text style={[styles.modeTitle, disabled && styles.modeTitleDisabled]}>{title}</Text>
        <Text style={styles.modeDesc}>{description}</Text>
      </View>
      <Feather name="chevron-right" size={20} color={disabled ? Colors.textTertiary : Colors.textSecondary} />
    </TouchableOpacity>
  );
}

export default function QuizScreen() {
  const insets = useSafeAreaInsets();
  const { drugs } = useApp();

  const hasDrugs = drugs.length > 0;
  const hasIngredients = drugs.some((d) => d.activeIngredients.length > 0);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 + 84 : 90;

  const handleStart = (mode: "brand_to_ingredient" | "ingredient_to_brand") => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push({ pathname: "/quiz/play", params: { mode } });
  };

  return (
    <View style={[styles.container, { paddingTop: topPad, paddingBottom: bottomPad }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Quiz Mode</Text>
        <Text style={styles.headerSub}>Test your pharmacology knowledge</Text>
      </View>

      {!hasDrugs ? (
        <View style={styles.noDataContainer}>
          <MaterialCommunityIcons name="pill-off" size={56} color={Colors.textTertiary} />
          <Text style={styles.noDataTitle}>No drugs in library</Text>
          <Text style={styles.noDataSubtitle}>
            Add at least one drug with active ingredients to start quizzing
          </Text>
          <TouchableOpacity
            style={styles.addDrugButton}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/drug/add");
            }}
          >
            <Feather name="plus" size={16} color={Colors.textInverse} />
            <Text style={styles.addDrugText}>Add Drug</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.modesContainer}>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{drugs.length}</Text>
              <Text style={styles.statLabel}>Drugs</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>
                {drugs.reduce((s, d) => s + d.activeIngredients.length, 0)}
              </Text>
              <Text style={styles.statLabel}>Ingredients</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{drugs.length * 10}</Text>
              <Text style={styles.statLabel}>Max Pts</Text>
            </View>
          </View>

          <Text style={styles.sectionLabel}>Choose a mode</Text>

          <ModeCard
            title="Brand → Ingredient"
            description="Given a brand name, enter the active ingredient(s)"
            icon="pill"
            color={Colors.primary}
            bgColor={Colors.primaryLight}
            onPress={() => handleStart("brand_to_ingredient")}
            disabled={!hasIngredients}
          />

          <ModeCard
            title="Ingredient → Brand"
            description="Given an active ingredient, name the brand(s) that contain it"
            icon="flask-outline"
            color={Colors.accent1}
            bgColor={Colors.accent1Light}
            onPress={() => handleStart("ingredient_to_brand")}
            disabled={!hasIngredients}
          />

          {!hasIngredients && (
            <View style={styles.warningBox}>
              <Feather name="alert-circle" size={16} color={Colors.warning} />
              <Text style={styles.warningText}>
                Add active ingredients to drugs before starting a quiz
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  headerSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  modesContainer: {
    paddingHorizontal: 20,
    flex: 1,
  },
  statsRow: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
  },
  statNum: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: "100%",
    backgroundColor: Colors.border,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  modeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  modeCardDisabled: {
    opacity: 0.5,
  },
  modeIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  modeContent: {
    flex: 1,
  },
  modeTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  modeTitleDisabled: {
    color: Colors.textSecondary,
  },
  modeDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  warningBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.warningLight,
    borderRadius: 10,
    padding: 12,
    marginTop: 4,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.warning,
  },
  noDataContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 12,
  },
  noDataTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  noDataSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  addDrugButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 8,
  },
  addDrugText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textInverse,
  },
});
