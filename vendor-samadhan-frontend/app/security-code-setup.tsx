// app/security-code-setup.tsx
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React, { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const SecurityCodeSetup: React.FC = () => {
    const router = useRouter();
    const [code, setCode] = useState('');
    const [confirmCode, setConfirmCode] = useState('');

    const handleSaveCode = async () => {
        if (code.length !== 4 || !/^\d+$/.test(code)) {
            Alert.alert('Error', 'Please enter a valid 4-digit PIN');
            return;
        }
        if (code !== confirmCode) {
            Alert.alert('Error', 'PIN and Confirm PIN do not match');
            return;
        }

        try {
            await SecureStore.setItemAsync('securityCode', code);
            await SecureStore.setItemAsync('securityCodeSet', 'true');
            Alert.alert('Success', 'Security code set successfully!');
            router.replace('/home_screen'); // after setup go to home
        } catch (error) {
            Alert.alert('Error', 'Failed to save security code');
        }
    };

    const handleBackToLogin = () => {
        router.back();
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View style={styles.card}>
                    <Text style={styles.title}>Set 4-Digit Security Code</Text>
                    <Text style={styles.subtitle}>
                        This code will be used for quick login instead of username & password.
                    </Text>

                    <Text style={styles.label}>Security Code</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter 4-digit code"
                        value={code}
                        onChangeText={setCode}
                        keyboardType="numeric"
                        maxLength={4}
                        secureTextEntry
                    />

                    <Text style={styles.label}>Confirm Security Code</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Re-enter 4-digit code"
                        value={confirmCode}
                        onChangeText={setConfirmCode}
                        keyboardType="numeric"
                        maxLength={4}
                        secureTextEntry
                    />

                    <TouchableOpacity style={styles.primaryButton} onPress={handleSaveCode}>
                        <Text style={styles.primaryButtonText}>Save Security Code</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.secondaryButton} onPress={handleBackToLogin}>
                        <Text style={styles.secondaryButtonText}>Back to Login</Text>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

export default SecurityCodeSetup;

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#EEF2FF',
    },
    container: {
        flex: 1,
        paddingHorizontal: 20,
        paddingBottom: 24,
        justifyContent: 'center',
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 18,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        color: '#111827',
        marginBottom: 8,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 13,
        color: '#6B7280',
        textAlign: 'center',
        marginBottom: 16,
    },
    label: {
        fontSize: 13,
        color: '#4B5563',
        marginBottom: 4,
        marginTop: 8,
    },
    input: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 18,
        letterSpacing: 8,
        textAlign: 'center',
        backgroundColor: '#F9FAFB',
    },
    primaryButton: {
        marginTop: 18,
        borderRadius: 14,
        backgroundColor: '#4F46E5',
        alignItems: 'center',
        paddingVertical: 12,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    secondaryButton: {
        marginTop: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#9CA3AF',
        paddingVertical: 10,
        alignItems: 'center',
    },
    secondaryButtonText: {
        color: '#4B5563',
        fontSize: 14,
        fontWeight: '500',
    },
});
