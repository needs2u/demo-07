import React, { useRef, useState } from 'react';
import { View, FlatList, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { resolveImageUrl } from '../../../api/client';
import { DEFAULT_RENTAL_IMAGES } from '../utils/imageUtils';

export default function PropertyCarousel({ images }) {
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);

  const imageList =
    Array.isArray(images) && images.length > 0
      ? images
          .map((img) => (typeof img === 'object' && img?.uri ? img.uri : img))
          .map((u) => (typeof u === 'string' ? (resolveImageUrl(u) || u) : null))
          .filter(Boolean)
      : [DEFAULT_RENTAL_IMAGES.default];

  const finalImages = imageList.length > 0 ? imageList : [DEFAULT_RENTAL_IMAGES.default];

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      setActiveIndex(viewableItems[0].index || 0);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  return (
    <View className="relative bg-slate-100">
      <FlatList
        ref={flatListRef}
        data={finalImages}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({ item }) => (
          <Image
            source={{ uri: item }}
            style={{ width: SCREEN_WIDTH, height: 280 }}
            contentFit="cover"
            transition={200}
          />
        )}
      />
      <View className="absolute bottom-4 left-0 right-0 flex-row justify-center gap-1.5">
        {finalImages.map((_, index) => (
          <View
            key={index}
            className={`h-2 rounded-full ${
              index === activeIndex
                ? 'bg-white w-6'
                : 'bg-white/50 w-2'
            }`}
          />
        ))}
      </View>
    </View>
  );
}
