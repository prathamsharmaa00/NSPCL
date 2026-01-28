// components/BackButton.tsx
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, ViewStyle } from 'react-native';

interface BackButtonProps {
    label?: string;               // optional label like "Back"
    style?: ViewStyle;            // optional styling from outside
    iconColor?: string;
    bgColor?: string;
}

const BackButton: React.FC<BackButtonProps> = ({
    label = '',
    style,
    iconColor = '#FFFFFF',
    bgColor = 'rgba(255,255,255,0.18)',
}) => {
    const router = useRouter();

    const handleBack = () => {
        router.back();
    };

    return (
        <TouchableOpacity
            onPress={handleBack}
            style={[styles.button, { backgroundColor: bgColor }, style]}
            activeOpacity={0.7}
        >
            <Text style={[styles.icon, { color: iconColor }]}>←</Text>
            {label ? <Text style={[styles.label, { color: iconColor }]}>{label}</Text> : null}
        </TouchableOpacity>
    );
};

export default BackButton;

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
    },
    icon: {
        fontSize: 18,
        fontWeight: '700',
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        marginLeft: 6,
    },
});
