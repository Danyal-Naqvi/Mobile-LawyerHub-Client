import React, { useContext, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
  Alert,
  Linking,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { ThemeContext } from "../context/ThemeContext";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

const { width } = Dimensions.get("window");

export default function BookDetailScreen({ route, navigation }) {
  const { book } = route.params;
  const { isDark } = useContext(ThemeContext);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);

  const palette = {
    bg: isDark ? "#11141E" : "#F8FAFC",
    surface: isDark ? "#1E222D" : "#FFFFFF",
    text: isDark ? "#F8FAFC" : "#0F172A",
    muted: isDark ? "#94A3B8" : "#64748B",
    accent: "#3B82F6",
    border: isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,36,0.05)",
  };

  function safeFilename(book) {
    if (book?.pdfFilename) return book.pdfFilename;
    const base = book?.title?.replace(/[^a-z0-9_\-\.]/gi, "_").slice(0, 40) || `book-${book?._id}`;
    return `${base}.pdf`;
  }

  async function downloadAndOpen() {
    if (!book?.pdfUrl) {
      Alert.alert("No PDF", "This book has no PDF URL.");
      return;
    }
    try {
      setDownloading(true);
      setProgress(0);

      const filename = safeFilename(book);
      const fileUri = FileSystem.documentDirectory + filename;
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      
      if (fileInfo.exists) {
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) await Sharing.shareAsync(fileUri);
        else await Linking.openURL(book.pdfUrl);
        return;
      }

      const downloadResumable = FileSystem.createDownloadResumable(
        book.pdfUrl, 
        fileUri, 
        {}, 
        (p) => {
          const pct = p.totalBytesExpectedToWrite ? p.totalBytesWritten / p.totalBytesExpectedToWrite : 0;
          setProgress(pct);
        }
      );
      
      const result = await downloadResumable.downloadAsync();
      if (result?.uri) {
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) await Sharing.shareAsync(result.uri);
        else await Linking.openURL(book.pdfUrl);
      }
    } catch (err) {
      Alert.alert("Download error", "Unable to download this file.");
    } finally {
      setDownloading(false);
      setProgress(0);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} bouncess={false}>
        {/* Header / Poster Area */}
        <View style={styles.headerImageContainer}>
          <Image source={{ uri: book.posterUrl }} style={styles.headerImage} />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.4)", isDark ? "#11141E" : "#F8FAFC"]}
            style={styles.gradient}
          />
          
          <TouchableOpacity 
            style={styles.backBtn} 
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="chevron-back" size={24} color={isDark ? "#fff" : "#000"} />
          </TouchableOpacity>
        </View>

        {/* Content Area */}
        <View style={styles.mainInfo}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Premium Resource</Text>
          </View>
          
          <Text style={[styles.title, { color: palette.text }]}>{book.title}</Text>
          <Text style={[styles.author, { color: palette.accent }]}>by {book.author || "Anonymous"}</Text>
          
          <View style={[styles.divider, { backgroundColor: palette.border }]} />
          
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Description</Text>
          <Text style={[styles.description, { color: palette.muted }]}>
            {book.description || "No description provided for this legal resource."}
          </Text>

          {/* Spacer for bottom bar */}
          <View style={{ height: 120 }} />
        </View>
      </ScrollView>

      {/* Floating Action Bar */}
      <View style={[styles.bottomBar, { backgroundColor: palette.surface, borderTopColor: palette.border }]}>
        <TouchableOpacity 
          style={[styles.primaryBtn, { backgroundColor: palette.accent }]}
          onPress={downloadAndOpen}
          disabled={downloading}
        >
          {downloading ? (
            <View style={styles.btnRow}>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.btnText}>Downloading {Math.round(progress * 100)}%</Text>
            </View>
          ) : (
            <View style={styles.btnRow}>
              <Ionicons name="cloud-download-outline" size={20} color="#fff" />
              <Text style={styles.btnText}>Download PDF</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  headerImageContainer: {
    width: width,
    height: width * 1.2,
    position: 'relative',
  },
  headerImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  gradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
  },
  backBtn: {
    position: 'absolute',
    top: 50,
    left: 20,
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  mainInfo: {
    paddingHorizontal: 24,
    marginTop: -40,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 12,
  },
  badgeText: {
    color: '#4F46E5',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 34,
  },
  author: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
  },
  divider: {
    height: 1,
    width: '100%',
    marginVertical: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  description: {
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '500',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
  },
  primaryBtn: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: "#3B82F6",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 8,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryBtn: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  }
});
