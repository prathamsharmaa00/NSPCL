// File: app/step3.tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef } from 'react';
import {
    Dimensions,
    Image,
    NativeScrollEvent,
    NativeSyntheticEvent,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

const STEP_DATA = {
    image: {
        uri: 'https://media.istockphoto.com/id/1490720064/vector/happy-confident-insured-businessman-cartoon-character-holding-protection-shield-with-check.jpg?s=612x612&w=0&k=20&c=395-gtEIf65MLYol6nn_BiFV8i3HpPQ-2hB7aVCboMI=',
    },
    title: 'Secure Vendor Platform',
    subtitle:
        'Your data is protected with enterprise-level security on NSPCL trusted infrastructure.',
    buttonIcon: 'shield-check-outline' as const,
    color: '#4CD964',
    buttonText: 'Get Started',
};

export default function OnboardingStep3() {
    const scrollViewRef = useRef<ScrollView>(null);

    const handleGesture = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const contentOffsetX = event.nativeEvent.contentOffset.x;
        if (contentOffsetX < -50) {
            router.push('/step2');
        }
    };

    const navigateToStep = (stepNumber: number) => {
        if (stepNumber === 1) {
            router.push('/step1');
        } else if (stepNumber === 2) {
            router.push('/step2');
        } else if (stepNumber === 3) {
            // already on step 3
        }
    };

    const handleNext = () => {
        router.push('/login');
    };

    const handleSkip = () => {
        router.push('/login');
    };

    const handleBack = () => {
        // Goes back to previous screen in stack
        router.back();
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" />

            {/* Top Bar */}
            <View style={styles.topBar}>
                <TouchableOpacity onPress={handleSkip}>
                    <Text style={styles.skipButton}>Skip</Text>
                </TouchableOpacity>
            </View>

            {/* Back Button */}
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
                <Text style={styles.backArrow}>{'‹'}</Text>
            </TouchableOpacity>

            {/* Swipeable Area */}
            <ScrollView
                ref={scrollViewRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                style={styles.scrollView}
                onMomentumScrollEnd={handleGesture}
            >
                <View style={styles.slide}>
                    <View style={styles.content}>
                        {/* Image Card */}
                        <View style={styles.cardContainer}>
                            <Image
                                source={STEP_DATA.image}
                                style={styles.image}
                                resizeMode="cover"
                            />
                            <View style={styles.overlay} />
                            <TouchableOpacity
                                style={[styles.fab, { backgroundColor: STEP_DATA.color }]}
                            >
                                <MaterialCommunityIcons
                                    name={STEP_DATA.buttonIcon}
                                    size={32}
                                    color="white"
                                />
                            </TouchableOpacity>
                        </View>

                        {/* Text Section */}
                        <View style={styles.textSection}>
                            <Text style={styles.title}>{STEP_DATA.title}</Text>
                            <Text style={styles.subtitle}>{STEP_DATA.subtitle}</Text>
                        </View>

                        {/* Pagination Dots */}
                        <View style={styles.paginationContainer}>
                            <TouchableOpacity
                                onPress={() => navigateToStep(1)}
                                style={styles.dotTouchable}
                            >
                                <View style={styles.dot} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => navigateToStep(2)}
                                style={styles.dotTouchable}
                            >
                                <View style={styles.dot} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => navigateToStep(3)}
                                style={styles.dotTouchable}
                            >
                                <View style={[styles.dot, styles.activeDot]} />
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </ScrollView>

            {/* Navigation Button */}
            <TouchableOpacity
                style={[styles.navButton, { backgroundColor: STEP_DATA.color }]}
                onPress={handleNext}
            >
                <Text style={styles.buttonText}>{STEP_DATA.buttonText}</Text>
            </TouchableOpacity>
        </SafeAreaView>
    );
}

// Same base styles as step1 & step2, with back button added
const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    topBar: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 10,
    },
    topPill: {
        flexDirection: 'row',
        backgroundColor: '#f1f1f1',
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    pillItemText: {
        fontSize: 14,
        color: '#666',
        fontWeight: '500',
    },
    divider: {
        width: 1,
        backgroundColor: '#ccc',
        marginHorizontal: 10,
    },
    skipButton: {
        fontSize: 16,
        color: '#666',
        fontWeight: '500',
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#f1f1f1',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 20,
        marginBottom: 10,
    },
    backArrow: {
        color: '#333',
        fontSize: 24,
        marginTop: -2,
    },
    scrollView: {
        flex: 1,
    },
    slide: {
        width: width,
        flex: 1,
    },
    content: {
        flex: 1,
        paddingHorizontal: 20,
    },
    cardContainer: {
        height: width * 0.8,
        borderRadius: 20,
        overflow: 'hidden',
        marginBottom: 30,
        position: 'relative',
    },
    image: {
        width: '100%',
        height: '100%',
    },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.1)',
    },
    fab: {
        position: 'absolute',
        bottom: 20,
        right: 20,
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
    textSection: {
        alignItems: 'center',
        marginBottom: 30,
        paddingHorizontal: 10,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 15,
        color: '#333',
    },
    subtitle: {
        fontSize: 16,
        textAlign: 'center',
        color: '#666',
        lineHeight: 24,
    },
    paginationContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 30,
    },
    dotTouchable: {
        padding: 8,
    },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#ddd',
        marginHorizontal: 5,
    },
    activeDot: {
        backgroundColor: '#4CD964',
        width: 12,
        height: 12,
    },
    navButton: {
        marginHorizontal: 20,
        marginBottom: 30,
        paddingVertical: 15,
        borderRadius: 25,
        alignItems: 'center',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
    buttonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: 'bold',
    },
    gestureHint: {
        padding: 10,
        alignItems: 'center',
    },
    gestureHintText: {
        fontSize: 12,
        color: '#999',
        fontStyle: 'italic',
    },
});
